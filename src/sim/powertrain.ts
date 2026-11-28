// Trem de força: pedal (one-pedal driving) → forças de tração, regeneração e freio de atrito.
// Curva do motor: força constante até a velocidade-base e potência constante acima dela.

import { VEHICLE_SPEC as SPEC } from '@/config/vehicleSpec';
import type { AccelerationMode, Gear, RegenLevel, StoppingMode } from '@/types/vehicle';
import { G, clamp, kphToMps, smoothstep } from './math';

export const ACCELERATION_PROFILES: Record<AccelerationMode, { force: number; power: number }> = {
  chill: { force: 0.5, power: 0.45 },
  standard: { force: 1, power: 1 },
  sport: { force: 1.08, power: 1.12 },
};

export const REGEN_PROFILES: Record<RegenLevel, number> = { standard: 1, low: 0.55 };

/** Força máxima de tração disponível a uma velocidade (N). */
export function availableTractionForce(speedMps: number, mode: AccelerationMode, dischargeLimitKw: number): number {
  const prof = ACCELERATION_PROFILES[mode];
  const powerW = Math.min(SPEC.maxPowerKw * prof.power, dischargeLimitKw) * 1000;
  const forceLimit = SPEC.maxTractionForceN * prof.force;
  return Math.max(0, Math.min(forceLimit, powerW / Math.max(Math.abs(speedMps), 0.5)));
}

/** Força máxima de regeneração disponível (N). */
export function availableRegenForce(speedMps: number, level: RegenLevel, regenLimitKw: number): number {
  const v = Math.abs(speedMps);
  const byPower = (regenLimitKw * 1000) / Math.max(v, 0.5);
  const force = Math.min(SPEC.maxRegenForceN * REGEN_PROFILES[level], byPower);
  // Abaixo de ~7 km/h o motor não consegue regenerar com eficiência: desvanecimento.
  return force * smoothstep(0.8, kphToMps(7), v);
}

export interface PowertrainInput {
  gear: Gear;
  speedMps: number;
  throttle: number;
  brake: number;
  accelerationMode: AccelerationMode;
  stoppingMode: StoppingMode;
  regenLevel: RegenLevel;
  regenLimitKw: number;
  dischargeLimitKw: number;
  /** Aceleração líquida comandada por TACC/AEB (m/s²) ou null. */
  accelCommandMps2: number | null;
  aebActive: boolean;
  /** Mantém o veículo parado (stop & go / AEB). */
  forceHold: boolean;
  obstacleLimit: boolean;
  frictionCoefficient: number;
  /** Forças resistivas (aero + rolamento) para feedforward do controlador (N, magnitude). */
  resistiveForceN: number;
  wasHolding: boolean;
}

export interface PowertrainOutput {
  /** Tração assinada no eixo do carro (+ para frente). */
  tractionForceN: number;
  regenForceN: number;
  frictionBrakeForceN: number;
  holdActive: boolean;
  creepActive: boolean;
  regenLimited: boolean;
  tractionControlActive: boolean;
  driverOverride: boolean;
}

const MASS_EFF = SPEC.massKg * SPEC.rotationalMassFactor;

export function computePowertrain(inp: PowertrainInput): PowertrainOutput {
  const v = inp.speedMps;
  const absV = Math.abs(v);
  const dir = inp.gear === 'R' ? -1 : 1;
  const drivable = inp.gear === 'D' || inp.gear === 'R';
  const p0 = SPEC.pedalCoastPoint;
  const muForce = inp.frictionCoefficient * SPEC.massKg * G;

  let traction = 0;
  let regen = 0;
  let friction = 0;
  let creep = false;
  let override = false;

  const fAvail = drivable ? availableTractionForce(v, inp.accelerationMode, inp.dischargeLimitKw) : 0;
  // Limitação de velocidade máxima (frente) e de ré.
  const vMax = inp.gear === 'R' ? kphToMps(SPEC.maxReverseSpeedKph) : kphToMps(SPEC.maxSpeedKph);
  const topSpeedTaper = 1 - smoothstep(vMax - kphToMps(inp.gear === 'R' ? 4 : 6), vMax, absV);
  const regenAvail = drivable ? availableRegenForce(v, inp.regenLevel, inp.regenLimitKw) : 0;
  const regenLimited = drivable && inp.regenLimitKw < SPEC.maxRegenPowerKw * 0.8;

  // 1) Pedal do acelerador (mapa com ponto neutro).
  let pedalTraction = 0;
  let pedalRegen = 0;
  if (drivable) {
    if (inp.throttle > p0) {
      const frac = Math.pow((inp.throttle - p0) / (1 - p0), 1.35);
      pedalTraction = frac * fAvail * topSpeedTaper;
    } else {
      const frac = (p0 - inp.throttle) / p0;
      // Regeneração só atua quando o carro se move no sentido da marcha engatada.
      const movingWithGear = v * dir > 0.05;
      pedalRegen = movingWithGear ? frac * regenAvail : 0;
    }
  }
  if (inp.obstacleLimit) pedalTraction = Math.min(pedalTraction, fAvail * 0.08);

  // 2) Comando de TACC/AEB (aceleração líquida desejada).
  if (inp.accelCommandMps2 !== null && drivable && !inp.aebActive) {
    const required = MASS_EFF * inp.accelCommandMps2 + inp.resistiveForceN;
    if (required >= 0) {
      const accTraction = Math.min(required, fAvail * topSpeedTaper);
      if (pedalTraction > accTraction) {
        override = true;
        traction = pedalTraction;
      } else {
        traction = accTraction;
      }
    } else {
      const need = -required;
      if (pedalTraction > 0) {
        override = true;
        traction = pedalTraction;
      } else {
        regen = Math.min(need, regenAvail);
        friction = need - regen;
      }
    }
  } else {
    traction = pedalTraction;
    regen = pedalRegen;
  }

  // 3) Modos de parada em baixa velocidade (sem comando automático e sem acelerador).
  let hold = false;
  const noPedal = inp.throttle <= p0;
  if (drivable && noPedal && inp.accelCommandMps2 === null && !inp.aebActive) {
    if (inp.stoppingMode === 'creep' && inp.brake < 0.02 && absV < kphToMps(SPEC.creepSpeedKph)) {
      const creepFrac = 1 - absV / kphToMps(SPEC.creepSpeedKph);
      // Creep só no sentido da marcha (se o carro anda ao contrário, o freio age).
      if (v * dir >= -0.05) {
        traction = SPEC.creepForceN * creepFrac;
        regen = 0;
        creep = true;
      }
    } else if (inp.stoppingMode === 'hold') {
      // Mistura: atrito compensa o desvanecimento da regeneração até parar e segurar.
      const regenFull = Math.min(SPEC.maxRegenForceN * REGEN_PROFILES[inp.regenLevel], (inp.regenLimitKw * 1000) / Math.max(absV, 0.5));
      const frac = (p0 - inp.throttle) / p0;
      if (absV < kphToMps(9)) friction = Math.max(friction, frac * regenFull - regen);
      if (absV < 0.35 || (inp.wasHolding && absV < 0.6)) hold = true;
    }
  }
  if (inp.forceHold && absV < 0.5 && inp.throttle <= p0) hold = true;
  if (hold) {
    traction = 0;
    friction = Math.max(friction, SPEC.massKg * 3);
  }

  // 4) Pedal de freio (atrito) e AEB.
  const pedalFriction = Math.pow(inp.brake, 1.2) * SPEC.massKg * SPEC.maxFrictionDecelMps2;
  friction = Math.max(friction, pedalFriction);
  if (inp.brake > 0.02) traction = 0;
  if (inp.aebActive) {
    traction = 0;
    regen = regenAvail;
    friction = Math.max(friction, SPEC.massKg * SPEC.maxFrictionDecelMps2 - regen);
  }

  // 5) Limite de aderência (controle de tração / ABS simplificados).
  let tc = false;
  if (traction > muForce) {
    traction = muForce;
    tc = true;
  }
  const brakeTotal = regen + friction;
  if (brakeTotal > muForce) {
    const scale = muForce / brakeTotal;
    regen *= scale;
    friction *= scale;
  }

  return {
    tractionForceN: traction * dir,
    regenForceN: regen,
    frictionBrakeForceN: friction,
    holdActive: hold,
    creepActive: creep,
    regenLimited,
    tractionControlActive: tc,
    driverOverride: override,
  };
}

/** Potência elétrica solicitada à bateria pelo trem de força (W, + descarga). */
export function drivetrainElectricalPowerW(tractionForceN: number, regenForceN: number, speedMps: number): number {
  const v = Math.abs(speedMps);
  const tractionMag = Math.abs(tractionForceN);
  const movingWithTraction = tractionForceN * speedMps >= 0;
  const mech = movingWithTraction ? tractionMag * v : 0;
  // Perdas de cobre ∝ F² (existem mesmo com o carro parado gerando torque).
  const copperLoss = tractionMag * tractionMag * 1.4e-5;
  const motoring = mech / SPEC.drivetrainEfficiency + copperLoss;
  const regenElectrical = regenForceN * v * SPEC.regenEfficiency - regenForceN * regenForceN * 0.8e-5;
  return motoring - Math.max(0, regenElectrical);
}

export function motorRpm(speedMps: number): number {
  return (Math.abs(speedMps) / SPEC.wheelRadiusM) * SPEC.gearRatio * (60 / (2 * Math.PI));
}

export function clampPedal(value: number): number {
  return clamp(value, 0, 1);
}
