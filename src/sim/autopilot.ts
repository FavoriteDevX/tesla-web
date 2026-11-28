// Autopilot simulado: percepção (líder, ponto cego, obstáculos), TACC (IDM),
// Autosteer (pure pursuit + feedforward de curvatura), troca de faixa automática,
// nag de mãos no volante, FCW/AEB, assistência de faixa, aviso de limite de velocidade.

import { VEHICLE_SPEC as SPEC } from '@/config/vehicleSpec';
import type {
  AutopilotState,
  DriverInput,
  Gear,
  TurnSignal,
  VehicleSettings,
  WorldState,
} from '@/types/vehicle';
import { DEG, clamp, kphToMps, lerp, mpsToKph, smoothstep } from './math';
import { LANE_COUNT, LANE_WIDTH_M, laneCenterD, laneFromD, road } from './road';
import { idmAcceleration } from './traffic';

export const AUTOSTEER_MAX_KPH = 140;
export const TACC_MAX_KPH = 150;
const NAG_WARN_S = 30;
const NAG_ESCALATE_S = 45;
const NAG_STRIKE_S = 60;
const DOUBLE_PULL_WINDOW_S = 0.55;

export interface NoticeRequest {
  code: string;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  durationS?: number;
}

export interface Perception {
  leadId: number | null;
  leadGapM: number | null;
  leadSpeedMps: number;
  ttcS: number | null;
  blindSpotLeft: boolean;
  blindSpotRight: boolean;
  frontObstacleM: number | null;
  rearObstacleM: number | null;
  vehicleAheadWithin200m: boolean;
}

/** Detecta objetos no corredor do ego (tráfego + cones). */
export function perceive(world: WorldState, egoSpeedMps: number, corridorD: number): Perception {
  const halfL = SPEC.lengthM / 2;
  const halfW = SPEC.widthM / 2;
  let lead: { id: number; gap: number; speed: number } | null = null;
  let front: number | null = null;
  let rear: number | null = null;
  let blindLeft = false;
  let blindRight = false;
  let ahead200 = false;
  const egoLane = laneFromD(world.egoD);

  for (const v of world.traffic) {
    const ds = v.s - world.egoS;
    const reach = halfW + v.widthM / 2 + 0.25;
    const inCorridor = Math.abs(v.d - corridorD) < reach;
    const inBody = Math.abs(v.d - world.egoD) < reach;
    if (ds > 0) {
      const gap = ds - halfL - v.lengthM / 2;
      if (inCorridor && gap < 200 && (lead === null || gap < lead.gap)) lead = { id: v.id, gap, speed: v.speedMps };
      if (inBody && (front === null || gap < front)) front = gap;
      if (gap < 200 && Math.abs(v.d - world.egoD) < 6) ahead200 = true;
    } else {
      const gap = -ds - halfL - v.lengthM / 2;
      if (inBody && (rear === null || gap < rear)) rear = gap;
    }
    // Ponto cego: faixa adjacente, do para-choque traseiro −8 m até +2 m à frente,
    // ou aproximação rápida por trás.
    const vLane = laneFromD(v.d);
    const lateralOk = Math.abs(v.d - laneCenterD(vLane)) < 2.2;
    const inZone = ds > -halfL - 8 && ds < halfL + 2;
    const closing = ds < 0 && ds > -30 && v.speedMps - egoSpeedMps > 4;
    if (lateralOk && (inZone || closing)) {
      if (vLane === egoLane - 1) blindLeft = true;
      if (vLane === egoLane + 1) blindRight = true;
    }
  }

  for (const cone of road.conesInRange(world.egoS - 20, world.egoS + 120)) {
    const ds = cone.s - world.egoS;
    const gap = Math.abs(ds) - halfL - 0.2;
    const inBody = Math.abs(cone.d - world.egoD) < halfW + 0.3;
    const inCorridor = Math.abs(cone.d - corridorD) < halfW + 0.3;
    if (ds > 0) {
      if (inCorridor && (lead === null || gap < lead.gap)) lead = { id: -2, gap, speed: 0 };
      if (inBody && (front === null || gap < front)) front = gap;
    } else if (inBody && (rear === null || gap < rear)) {
      rear = gap;
    }
  }

  let ttc: number | null = null;
  if (lead) {
    const closing = egoSpeedMps - lead.speed;
    if (closing > 0.3) ttc = Math.max(lead.gap, 0) / closing;
  }
  return {
    leadId: lead?.id ?? null,
    leadGapM: lead?.gap ?? null,
    leadSpeedMps: lead?.speed ?? 0,
    ttcS: ttc,
    blindSpotLeft: blindLeft,
    blindSpotRight: blindRight,
    frontObstacleM: front,
    rearObstacleM: rear,
    vehicleAheadWithin200m: ahead200,
  };
}

export interface EngageContext {
  gear: Gear;
  speedMps: number;
  doorsOpen: boolean;
  seatbelt: boolean;
  collision: boolean;
  brakeApplied: boolean;
  settings: VehicleSettings;
  world: WorldState;
}

export function taccBlocker(ctx: EngageContext): string | null {
  if (ctx.gear !== 'D') return 'Engate a marcha D para usar o controle de cruzeiro.';
  if (ctx.doorsOpen) return 'Feche todas as portas para usar o controle de cruzeiro.';
  if (!ctx.seatbelt) return 'Afivele o cinto de segurança.';
  if (ctx.collision) return 'Sistema indisponível após colisão.';
  if (ctx.brakeApplied) return 'Solte o pedal do freio.';
  if (mpsToKph(ctx.speedMps) > TACC_MAX_KPH) return `Velocidade acima de ${TACC_MAX_KPH} km/h.`;
  return null;
}

export function autosteerBlocker(ctx: EngageContext, ap: AutopilotState): string | null {
  const t = taccBlocker(ctx);
  if (t) return t;
  if (!ctx.settings.autosteerEnabled) return 'Ative o Autosteer em Configurações → Autopilot.';
  if (ap.autosteerLockedOut) return 'Autosteer indisponível no restante desta viagem.';
  if (mpsToKph(ctx.speedMps) > AUTOSTEER_MAX_KPH) return `Autosteer limitado a ${AUTOSTEER_MAX_KPH} km/h.`;
  if (ctx.world.offRoad) return 'Faixas não detectadas.';
  if (Math.abs(ctx.world.egoHeadingRel) > 0.3) return 'Alinhe o veículo à faixa.';
  const lane = laneFromD(ctx.world.egoD);
  if (Math.abs(ctx.world.egoD - laneCenterD(lane)) > 1.5) return 'Posicione o veículo dentro da faixa.';
  return null;
}

function initialSetSpeed(ctx: EngageContext): number {
  const current = Math.round(mpsToKph(Math.max(ctx.speedMps, 0)) / 5) * 5;
  if (ctx.settings.setSpeedFromLimit) {
    const limit = road.speedLimitAt(ctx.world.egoS) + ctx.settings.speedOffsetKph;
    return clamp(Math.max(current, limit), 30, TACC_MAX_KPH);
  }
  return clamp(Math.max(current, 30), 30, TACC_MAX_KPH);
}

export interface StalkResult {
  autopilot: AutopilotState;
  notice: NoticeRequest | null;
}

/** Puxada do stalk para baixo estando em D: 1× TACC, 2× rápido Autosteer. */
export function stalkDownInDrive(ap: AutopilotState, ctx: EngageContext, simTimeS: number): StalkResult {
  const presses = [...ap.stalkPressTimesS.filter((t) => simTimeS - t < DOUBLE_PULL_WINDOW_S), simTimeS];
  const wantsAutosteer = presses.length >= 2 || ap.mode === 'tacc';
  const base: AutopilotState = { ...ap, stalkPressTimesS: presses.slice(-2) };

  if (ap.resumeRequired) return { autopilot: { ...base, resumeRequired: false, stoppedHoldS: 0 }, notice: null };

  if (wantsAutosteer && ap.mode !== 'autosteer') {
    const blocker = autosteerBlocker(ctx, ap);
    if (blocker) {
      return { autopilot: base, notice: { code: 'AP_autosteer_unavailable', severity: 'warning', title: 'Autosteer indisponível', message: blocker } };
    }
    const lane = laneFromD(ctx.world.egoD);
    return {
      autopilot: {
        ...base,
        mode: 'autosteer',
        setSpeedKph: ap.mode === 'off' ? initialSetSpeed(ctx) : Math.min(ap.setSpeedKph, AUTOSTEER_MAX_KPH),
        targetLane: lane,
        plannedTargetD: laneCenterD(lane),
        handsOnTimerS: 0,
        nagLevel: 0,
        steerOverrideTimerS: 0,
        laneChange: null,
      },
      notice: { code: 'AP_autosteer_on', severity: 'info', title: 'Autosteer ativado', message: 'Mantenha as mãos no volante e esteja pronto para assumir.', durationS: 3 },
    };
  }

  if (ap.mode === 'off') {
    const blocker = taccBlocker(ctx);
    if (blocker) {
      return { autopilot: base, notice: { code: 'AP_tacc_unavailable', severity: 'warning', title: 'Controle de cruzeiro indisponível', message: blocker } };
    }
    return {
      autopilot: { ...base, mode: 'tacc', setSpeedKph: initialSetSpeed(ctx), stoppedHoldS: 0, resumeRequired: false },
      notice: null,
    };
  }
  return { autopilot: base, notice: null };
}

export function disengageAutopilot(ap: AutopilotState, reason: string | null): StalkResult {
  if (ap.mode === 'off') return { autopilot: ap, notice: null };
  return {
    autopilot: { ...ap, mode: 'off', laneChange: null, nagLevel: 0, handsOnTimerS: 0, resumeRequired: false, stoppedHoldS: 0 },
    notice: reason ? { code: 'AP_disengaged', severity: 'warning', title: 'Autopilot desengatado', message: reason, durationS: 4 } : null,
  };
}

export interface AutopilotStepInput {
  ap: AutopilotState;
  gear: Gear;
  speedMps: number;
  steeringWheelDeg: number;
  world: WorldState;
  settings: VehicleSettings;
  turnSignal: TurnSignal;
  input: DriverInput;
  doorsOpen: boolean;
  seatbelt: boolean;
}

export interface AutopilotStepOutput {
  autopilot: AutopilotState;
  perception: Perception;
  accelCommandMps2: number | null;
  aebActive: boolean;
  forceHold: boolean;
  steerCommandDeg: number | null;
  assistDeg: number;
  cancelTurnSignal: boolean;
  obstacleLimit: boolean;
  notices: NoticeRequest[];
}

const FCW_TTC: Record<VehicleSettings['fcwSensitivity'], number> = { off: 0, late: 1.6, medium: 2.2, early: 3.0 };

function maxCurvatureAhead(s: number): number {
  let k = 0;
  for (const ahead of [15, 40, 70, 110, 150]) k = Math.max(k, Math.abs(road.curvatureAt(s + ahead)));
  return k;
}

export function stepAutopilot(inp: AutopilotStepInput, dt: number): AutopilotStepOutput {
  let ap: AutopilotState = { ...inp.ap };
  const notices: NoticeRequest[] = [];
  const v = inp.speedMps;
  const kph = mpsToKph(v);
  const w = inp.world;
  let cancelTurnSignal = false;

  // ---------- Desengates por condição ----------
  const brakeApplied = inp.input.brake > 0.05;
  if (ap.mode !== 'off') {
    let reason: string | null = null;
    if (inp.gear !== 'D') reason = 'Marcha alterada.';
    else if (brakeApplied) reason = 'Freio acionado.';
    else if (inp.doorsOpen) reason = 'Porta aberta.';
    else if (!inp.seatbelt) reason = 'Cinto de segurança desafivelado.';
    else if (w.collision) reason = 'Colisão detectada.';
    if (reason) {
      const r = disengageAutopilot(ap, reason);
      ap = r.autopilot;
      if (r.notice) notices.push(r.notice);
    }
  }

  // ---------- Autosteer: mãos no volante, override, limites ----------
  const touching = inp.input.steeringAbsolute !== null || inp.input.steeringRate !== 0;
  if (ap.mode === 'autosteer') {
    if (touching) {
      ap.handsOnTimerS = 0;
      if (ap.nagLevel > 0) ap.nagLevel = 0;
      const absDiff = inp.input.steeringAbsolute !== null ? Math.abs(inp.input.steeringAbsolute * SPEC.maxSteeringWheelDeg - ap.commandedSteerDeg) : 0;
      ap.steerOverrideTimerS = inp.input.steeringRate !== 0 || absDiff > 30 ? ap.steerOverrideTimerS + dt : 0;
    } else {
      ap.steerOverrideTimerS = 0;
      ap.handsOnTimerS += dt;
    }
    if (ap.steerOverrideTimerS > 0.35) {
      ap = { ...ap, mode: 'tacc', laneChange: null, nagLevel: 0, steerOverrideTimerS: 0 };
      notices.push({ code: 'AP_autosteer_override', severity: 'warning', title: 'Autosteer desengatado', message: 'Volante assumido pelo motorista. Controle de cruzeiro permanece ativo.', durationS: 4 });
    } else if (kph > AUTOSTEER_MAX_KPH + 2) {
      ap = { ...ap, mode: 'tacc', laneChange: null, autosteerLockedOut: true, strikes: ap.strikes + 1 };
      notices.push({ code: 'AP_overspeed_strike', severity: 'critical', title: 'Autosteer indisponível', message: `Velocidade acima de ${AUTOSTEER_MAX_KPH} km/h. Indisponível no restante da viagem.`, durationS: 8 });
    } else if (ap.handsOnTimerS > NAG_STRIKE_S) {
      ap = { ...ap, mode: 'tacc', laneChange: null, nagLevel: 0, handsOnTimerS: 0, autosteerLockedOut: true, strikes: ap.strikes + 1 };
      notices.push({ code: 'AP_nag_strike', severity: 'critical', title: 'Autosteer indisponível', message: 'Mãos não detectadas no volante. Indisponível no restante da viagem.', durationS: 8 });
    } else {
      ap.nagLevel = ap.handsOnTimerS > NAG_ESCALATE_S ? 2 : ap.handsOnTimerS > NAG_WARN_S ? 1 : 0;
    }
  }

  // ---------- Troca de faixa automática ----------
  const corridorBase = ap.mode === 'autosteer' ? ap.plannedTargetD : w.egoD + Math.sin(w.egoHeadingRel) * 12;
  const perception = perceive(w, v, corridorBase);

  if (ap.mode === 'autosteer') {
    const lc = ap.laneChange;
    if (!lc && inp.turnSignal !== 'off' && inp.settings.autoLaneChange) {
      const delta = inp.turnSignal === 'left' ? -1 : 1;
      const targetLane = ap.targetLane + delta;
      if (targetLane < 0 || targetLane >= LANE_COUNT) {
        notices.push({ code: 'AP_no_lane', severity: 'info', title: 'Troca de faixa indisponível', message: 'Não há faixa nesse sentido.', durationS: 3 });
        cancelTurnSignal = true;
      } else if (kph < 40) {
        notices.push({ code: 'AP_lc_speed', severity: 'info', title: 'Troca de faixa indisponível', message: 'Troca automática acima de 40 km/h.', durationS: 3 });
        cancelTurnSignal = true;
      } else {
        ap.laneChange = { direction: inp.turnSignal, fromLane: ap.targetLane, targetLane, progress: 0, waitingS: 0, started: false };
      }
    }
    if (ap.laneChange) {
      const c = { ...ap.laneChange };
      if (!c.started) {
        const blocked = c.direction === 'left' ? perception.blindSpotLeft : perception.blindSpotRight;
        if (inp.turnSignal === 'off') {
          ap.laneChange = null;
        } else if (!blocked) {
          c.started = true;
          ap.laneChange = c;
        } else {
          c.waitingS += dt;
          ap.laneChange = c;
          if (c.waitingS > 6) {
            ap.laneChange = null;
            cancelTurnSignal = true;
            notices.push({ code: 'AP_lc_cancel', severity: 'warning', title: 'Troca de faixa cancelada', message: 'Faixa adjacente ocupada.', durationS: 4 });
          }
        }
      }
      if (ap.laneChange?.started) {
        const p = Math.min(1, ap.laneChange.progress + dt / clamp(5.5 - kph / 60, 3.2, 5));
        ap.laneChange = { ...ap.laneChange, progress: p };
        ap.plannedTargetD = lerp(laneCenterD(ap.laneChange.fromLane), laneCenterD(ap.laneChange.targetLane), smoothstep(0, 1, p));
        if (p >= 1) {
          ap.targetLane = ap.laneChange.targetLane;
          ap.laneChange = null;
          cancelTurnSignal = true;
        }
      }
    }
    if (!ap.laneChange) ap.plannedTargetD = laneCenterD(ap.targetLane);
  } else {
    ap.laneChange = null;
    ap.targetLane = laneFromD(w.egoD);
    ap.plannedTargetD = laneCenterD(ap.targetLane);
  }

  // ---------- Controle lateral (Autosteer) ----------
  let steerCommandDeg: number | null = null;
  if (ap.mode === 'autosteer') {
    const absV = Math.max(Math.abs(v), 1);
    const lookahead = clamp(absV * 1.1, 8, 45);
    const kAhead = road.curvatureAt(w.egoS + lookahead * 0.5);
    const error = ap.plannedTargetD - w.egoD;
    const psiDesired = Math.atan2(error, lookahead);
    const deltaFf = Math.atan(SPEC.wheelbaseM * kAhead * (1 + 0.0016 * absV * absV));
    const delta = deltaFf + 1.7 * (psiDesired - w.egoHeadingRel);
    steerCommandDeg = clamp((delta / DEG) * SPEC.steeringRatio, -220, 220);
    ap.commandedSteerDeg = steerCommandDeg;
  } else {
    ap.commandedSteerDeg = inp.steeringWheelDeg;
  }

  // ---------- Controle longitudinal (TACC, stop & go) ----------
  let accelCommand: number | null = null;
  let forceHold = false;
  if (ap.mode !== 'off') {
    const vSetKph = ap.mode === 'autosteer' ? Math.min(ap.setSpeedKph, AUTOSTEER_MAX_KPH) : ap.setSpeedKph;
    const kCurve = ap.mode === 'autosteer' ? maxCurvatureAhead(w.egoS) : 0;
    const vCurve = kCurve > 1e-5 ? Math.sqrt(2.3 / kCurve) : Infinity;
    const v0 = Math.min(kphToMps(vSetKph), vCurve);
    const aMax = inp.settings.accelerationMode === 'chill' ? 1.1 : inp.settings.accelerationMode === 'sport' ? 2.3 : 1.8;
    const headway = 0.9 + (clamp(ap.followDistance, 1, 7) - 1) * 0.3;
    const gap = perception.leadGapM ?? Infinity;
    const dv = v - perception.leadSpeedMps;
    let a = idmAcceleration(Math.max(v, 0), v0, gap, dv, aMax, 2.5, headway, 3.5);
    a = clamp(a, -5, aMax);

    if (Math.abs(v) < 0.3 && a < 0.2) {
      forceHold = true;
      ap.stoppedHoldS += dt;
      a = Math.min(a, 0);
    } else if (Math.abs(v) < 0.3 && a >= 0.2 && ap.stoppedHoldS > 3 && !ap.resumeRequired) {
      ap.resumeRequired = true;
      notices.push({ code: 'AP_resume', severity: 'info', title: 'Toque no acelerador para retomar', message: 'O veículo à frente avançou.', durationS: 5 });
    }
    if (ap.resumeRequired) {
      if (inp.input.throttle > 0.2) {
        ap.resumeRequired = false;
        ap.stoppedHoldS = 0;
      } else {
        forceHold = true;
        a = Math.min(a, 0);
      }
    }
    if (Math.abs(v) >= 0.3) ap.stoppedHoldS = 0;
    accelCommand = a;
  }

  // ---------- FCW / AEB ----------
  const ttc = perception.ttcS;
  const fcwThreshold = FCW_TTC[inp.settings.fcwSensitivity];
  const movingForward = inp.gear === 'D' && v > kphToMps(7);
  ap.fcwActive = movingForward && fcwThreshold > 0 && ttc !== null && ttc < fcwThreshold && (perception.leadGapM ?? 999) < 90;
  let aeb = ap.aebActive;
  if (inp.settings.aebEnabled && inp.gear === 'D' && v > kphToMps(5)) {
    if (!aeb && ttc !== null && ttc < 1.25 && (perception.leadGapM ?? 999) < 35 && inp.input.brake < 0.7) {
      aeb = true;
      notices.push({ code: 'AEB_active', severity: 'critical', title: 'Frenagem automática de emergência', message: 'Obstáculo à frente. Frenagem aplicada.', durationS: 6 });
    }
  }
  if (aeb && (ttc === null || ttc > 3 || Math.abs(v) < 0.3)) {
    aeb = false;
    ap.aebHoldS = Math.abs(v) < 0.3 ? 1.5 : 0;
    if (ap.mode !== 'off') {
      const r = disengageAutopilot(ap, 'Frenagem de emergência.');
      ap = r.autopilot;
      if (r.notice) notices.push(r.notice);
      accelCommand = null;
    }
  }
  ap.aebActive = aeb;
  if (ap.aebHoldS > 0) {
    ap.aebHoldS = Math.max(0, ap.aebHoldS - dt);
    forceHold = true;
  }

  // ---------- Assistência de faixa (sem Autosteer) ----------
  let assistDeg = 0;
  ap.laneDeparture = 'none';
  if (ap.mode !== 'autosteer' && inp.settings.laneAssist !== 'off' && inp.turnSignal === 'off' && kph > 64 && kph < 145 && !w.offRoad) {
    const lane = laneFromD(w.egoD);
    const center = laneCenterD(lane);
    const halfW = SPEC.widthM / 2;
    const leftEdge = w.egoD + halfW - (center + LANE_WIDTH_M / 2);
    const rightEdge = center - LANE_WIDTH_M / 2 - (w.egoD - halfW);
    const lateral = Math.sin(w.egoHeadingRel);
    if (leftEdge > -0.1 && lateral > 0.004) ap.laneDeparture = 'left';
    else if (rightEdge > -0.1 && lateral < -0.004) ap.laneDeparture = 'right';
    if (ap.laneDeparture !== 'none' && inp.settings.laneAssist === 'assist') {
      assistDeg = ap.laneDeparture === 'left' ? -8 : 8;
    }
  }

  // ---------- Limite de velocidade ----------
  const limit = road.speedLimitAt(w.egoS);
  const exceeded = inp.settings.speedLimitWarning !== 'off' && kph > limit + inp.settings.speedOffsetKph + 3;
  if (exceeded && !ap.speedLimitExceeded && inp.settings.speedLimitWarning === 'chime') {
    notices.push({ code: 'SPD_limit', severity: 'info', title: `Limite de velocidade ${limit} km/h`, message: 'Velocidade acima do limite da via.', durationS: 3 });
  }
  ap.speedLimitExceeded = exceeded;

  // ---------- Aceleração consciente de obstáculos ----------
  const obstacleAhead = inp.gear === 'D' ? perception.frontObstacleM : inp.gear === 'R' ? perception.rearObstacleM : null;
  const obstacleLimit = Math.abs(v) < kphToMps(16) && obstacleAhead !== null && obstacleAhead < 2.5 && inp.input.throttle > 0.5;

  ap.leadVehicleId = perception.leadId;
  ap.leadGapM = perception.leadGapM;
  ap.leadRelSpeedMps = perception.leadId !== null ? perception.leadSpeedMps - v : null;
  ap.timeToCollisionS = ttc;
  ap.blindSpotLeft = perception.blindSpotLeft;
  ap.blindSpotRight = perception.blindSpotRight;

  return {
    autopilot: ap,
    perception,
    accelCommandMps2: aeb ? null : accelCommand,
    aebActive: aeb,
    forceHold,
    steerCommandDeg,
    assistDeg,
    cancelTurnSignal,
    obstacleLimit,
    notices,
  };
}

export function createAutopilot(): AutopilotState {
  return {
    mode: 'off',
    setSpeedKph: 100,
    followDistance: 3,
    targetLane: 1,
    laneChange: null,
    leadVehicleId: null,
    leadGapM: null,
    leadRelSpeedMps: null,
    timeToCollisionS: null,
    fcwActive: false,
    aebActive: false,
    aebHoldS: 0,
    blindSpotLeft: false,
    blindSpotRight: false,
    laneDeparture: 'none',
    handsOnTimerS: 0,
    steerOverrideTimerS: 0,
    nagLevel: 0,
    strikes: 0,
    autosteerLockedOut: false,
    stalkPressTimesS: [],
    stoppedHoldS: 0,
    resumeRequired: false,
    speedLimitExceeded: false,
    commandedSteerDeg: 0,
    plannedTargetD: 0,
  };
}
