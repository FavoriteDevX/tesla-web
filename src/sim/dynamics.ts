// Dinâmica longitudinal (forças) e lateral (modelo bicicleta cinemático com gradiente de
// subesterço) integradas em coordenadas de Frenet sobre a estrada.

import { VEHICLE_SPEC as SPEC } from '@/config/vehicleSpec';
import type { Gear } from '@/types/vehicle';
import { DEG, G, approach, clamp, kphToMps } from './math';

const MASS_EFF = SPEC.massKg * SPEC.rotationalMassFactor;
/** Gradiente de subesterço (s²/m²): reduz a guinada em alta velocidade. */
const UNDERSTEER_GRADIENT = 0.0016;

export function aeroDragForce(speedMps: number): number {
  return 0.5 * SPEC.airDensityKgM3 * SPEC.dragCoefficient * SPEC.frontalAreaM2 * speedMps * speedMps;
}

export function rollingResistanceForce(offRoad: boolean): number {
  return (offRoad ? SPEC.offRoadRollingResistance : SPEC.rollingResistance) * SPEC.massKg * G;
}

export interface LongitudinalInput {
  speedMps: number;
  gear: Gear;
  tractionForceN: number;
  regenForceN: number;
  frictionBrakeForceN: number;
  offRoad: boolean;
  /** Inclinação da via (rad, + subida). */
  gradeRad: number;
}

export interface LongitudinalOutput {
  speedMps: number;
  accelerationMps2: number;
}

/**
 * Integra a velocidade com tratamento de atrito estático: forças resistivas nunca
 * invertem o sentido do movimento; em repouso só há partida se a tração vencer a resistência.
 */
export function stepLongitudinal(inp: LongitudinalInput, dt: number): LongitudinalOutput {
  const v = inp.speedMps;
  if (inp.gear === 'P') {
    // Trava de estacionamento: imobiliza rapidamente.
    const next = approach(v, 0, 12, dt);
    return { speedMps: next, accelerationMps2: (next - v) / dt };
  }
  const gravity = -SPEC.massKg * G * Math.sin(inp.gradeRad);
  const opposing = inp.regenForceN + inp.frictionBrakeForceN + aeroDragForce(v) + rollingResistanceForce(inp.offRoad);
  const drive = inp.tractionForceN + gravity;

  let next: number;
  if (Math.abs(v) < 0.02) {
    if (Math.abs(drive) > opposing) {
      next = v + ((drive - Math.sign(drive) * opposing) / MASS_EFF) * dt;
    } else {
      next = 0;
    }
  } else {
    const a = (drive - Math.sign(v) * opposing) / MASS_EFF;
    next = v + a * dt;
    // Resistências não podem inverter o sentido: zera ao cruzar o zero sem tração nesse sentido.
    if (Math.sign(next) !== Math.sign(v) && Math.sign(drive) !== Math.sign(next)) next = 0;
  }
  return { speedMps: next, accelerationMps2: (next - v) / dt };
}

export interface SteeringInput {
  currentWheelDeg: number;
  speedMps: number;
  /** Comando do Autosteer (graus de volante) ou null. */
  autosteerDeg: number | null;
  /** Volante absoluto normalizado (touch) ou null. */
  absolute: number | null;
  /** Taxa de teclado −1..1. */
  rate: number;
  /** Correção da assistência de faixa (graus de volante). */
  assistDeg: number;
  steeringModeFactor: number;
}

/** Atualiza o ângulo do volante a partir das fontes de comando (prioridade: motorista > Autosteer). */
export function stepSteering(inp: SteeringInput, dt: number): number {
  const max = SPEC.maxSteeringWheelDeg;
  const kph = Math.abs(inp.speedMps) * 3.6;
  let wheel = inp.currentWheelDeg;
  if (inp.absolute !== null) {
    wheel = approach(wheel, clamp(inp.absolute, -1, 1) * max, 1400, dt);
  } else if (inp.rate !== 0) {
    // Teclado: giro mais lento em alta velocidade para manter controlabilidade.
    const rate = (SPEC.keyboardSteerRateDegS * inp.steeringModeFactor) / (1 + kph / 35);
    wheel += inp.rate * rate * dt;
  } else if (inp.autosteerDeg !== null) {
    wheel = approach(wheel, inp.autosteerDeg, 380, dt);
  } else if (Math.abs(inp.speedMps) > 0.3) {
    // Auto-centragem (cáster): mais forte com a velocidade.
    wheel = approach(wheel, 0, 70 + kph * 4, dt);
  }
  wheel += inp.assistDeg * dt * 4;
  return clamp(wheel, -max, max);
}

/** Ângulo de esterço da roda (modelo bicicleta) a partir do volante, em rad. */
export function roadWheelAngleRad(steeringWheelDeg: number): number {
  return (steeringWheelDeg / SPEC.steeringRatio) * DEG;
}

/** Ângulos de Ackermann (rad) das rodas esquerda/direita para um esterço médio `delta`. */
export function ackermannAngles(delta: number, wheelbase = SPEC.wheelbaseM, track = SPEC.trackM): { left: number; right: number } {
  if (Math.abs(delta) < 1e-5) return { left: delta, right: delta };
  const r = wheelbase / Math.tan(delta);
  // r > 0: curva à esquerda (roda esquerda é a interna).
  return {
    left: Math.atan(wheelbase / (r - track / 2)),
    right: Math.atan(wheelbase / (r + track / 2)),
  };
}

export interface FrenetPose {
  s: number;
  d: number;
  headingRel: number;
}

export interface LateralOutput extends FrenetPose {
  yawRateRadS: number;
  lateralAccelerationMps2: number;
}

/**
 * Integra a pose em Frenet:
 *   ṡ = v cos ψr / (1 − κ d),  ḋ = v sin ψr,  ψ̇r = ω − κ ṡ
 * com ω = v tan δ / (L (1 + K v²)), limitado pela aderência lateral.
 */
export function stepFrenet(
  pose: FrenetPose,
  speedMps: number,
  deltaRad: number,
  curvature: number,
  frictionCoefficient: number,
  dt: number,
): LateralOutput {
  const v = speedMps;
  let omega = (v * Math.tan(deltaRad)) / (SPEC.wheelbaseM * (1 + UNDERSTEER_GRADIENT * v * v));
  const latLimit = frictionCoefficient * G * 0.95;
  if (Math.abs(v * omega) > latLimit) omega = (Math.sign(omega) * latLimit) / Math.max(Math.abs(v), 0.1);
  const denom = Math.max(1 - curvature * pose.d, 0.2);
  const sDot = (v * Math.cos(pose.headingRel)) / denom;
  const dDot = v * Math.sin(pose.headingRel);
  const psiDot = omega - curvature * sDot;
  return {
    s: pose.s + sDot * dt,
    d: pose.d + dDot * dt,
    headingRel: pose.headingRel + psiDot * dt,
    yawRateRadS: omega,
    lateralAccelerationMps2: v * omega,
  };
}

/** Coeficiente de atrito pneu-pista: seco ≈ 1,0; molhado cai com a intensidade da chuva. */
export function roadFriction(rainIntensity: number, offRoad: boolean): number {
  const wet = 1 - 0.3 * clamp(rainIntensity * 1.4, 0, 1);
  return offRoad ? wet * 0.6 : wet;
}

export const STANDSTILL_MPS = kphToMps(0.5);
