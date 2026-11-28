// Tráfego procedural: Intelligent Driver Model (IDM) por faixa + troca de faixa
// com critério de incentivo/segurança (MOBIL simplificado). Janela móvel ao redor do ego.

import type { TrafficVehicle, TrafficVehicleType, TurnSignal } from '@/types/vehicle';
import { clamp, kphToMps, lerp, smoothstep } from './math';
import { pick, randRange, weightedPick, type Rng } from './random';
import { LANE_COUNT, LANE_WIDTH_M, laneCenterD, road } from './road';

export const TRAFFIC_WINDOW_BEHIND_M = 170;
export const TRAFFIC_WINDOW_AHEAD_M = 480;
export const MAX_TRAFFIC = 24;

interface VehicleProfile {
  length: number;
  width: number;
  aMax: number;
  bComfort: number;
  headway: number;
  laneChangeS: number;
  speedFactor: [number, number];
}

const PROFILES: Record<TrafficVehicleType, VehicleProfile> = {
  sedan: { length: 4.7, width: 1.85, aMax: 1.7, bComfort: 2.2, headway: 1.3, laneChangeS: 3.6, speedFactor: [0.92, 1.12] },
  suv: { length: 4.85, width: 1.95, aMax: 1.5, bComfort: 2.2, headway: 1.4, laneChangeS: 3.8, speedFactor: [0.9, 1.08] },
  hatch: { length: 4.15, width: 1.78, aMax: 1.5, bComfort: 2.2, headway: 1.3, laneChangeS: 3.4, speedFactor: [0.88, 1.06] },
  pickup: { length: 5.4, width: 1.98, aMax: 1.3, bComfort: 2.0, headway: 1.5, laneChangeS: 4.0, speedFactor: [0.88, 1.05] },
  truck: { length: 9.8, width: 2.5, aMax: 0.7, bComfort: 1.6, headway: 2.0, laneChangeS: 5.5, speedFactor: [0.74, 0.86] },
  bus: { length: 12.5, width: 2.55, aMax: 0.8, bComfort: 1.6, headway: 1.9, laneChangeS: 5.5, speedFactor: [0.8, 0.9] },
  motorcycle: { length: 2.15, width: 0.85, aMax: 2.6, bComfort: 2.6, headway: 1.0, laneChangeS: 2.2, speedFactor: [0.95, 1.18] },
};

const TYPE_WEIGHTS: readonly (readonly [TrafficVehicleType, number])[] = [
  ['sedan', 34],
  ['suv', 24],
  ['hatch', 15],
  ['pickup', 10],
  ['truck', 9],
  ['bus', 3],
  ['motorcycle', 5],
];

const COLORS = ['#d9dce1', '#c7cbd1', '#e6e8eb', '#b8bdc4', '#cfd3d8', '#dfe2e6'];

export function trafficProfile(type: TrafficVehicleType): VehicleProfile {
  return PROFILES[type];
}

export interface EgoFootprint {
  s: number;
  d: number;
  speedMps: number;
  lengthM: number;
  widthM: number;
}

/** Faixas ocupadas por um corpo de largura `width` centrado em `d`. */
export function occupiedLanes(d: number, width: number): number[] {
  const lanes: number[] = [];
  for (let lane = 0; lane < LANE_COUNT; lane++) {
    const overlap = LANE_WIDTH_M / 2 + width / 2 - Math.abs(d - laneCenterD(lane));
    if (overlap > 0.35) lanes.push(lane);
  }
  return lanes;
}

/** Aceleração IDM. `gap` em metros (Infinity = via livre), `dv` = v − v_líder. */
export function idmAcceleration(
  v: number,
  v0: number,
  gap: number,
  dv: number,
  aMax: number,
  b: number,
  headway: number,
  s0 = 2.5,
): number {
  const free = 1 - Math.pow(Math.max(v, 0) / Math.max(v0, 0.1), 4);
  if (!Number.isFinite(gap)) return aMax * free;
  const sStar = s0 + Math.max(0, v * headway + (v * dv) / (2 * Math.sqrt(aMax * b)));
  const g = Math.max(gap, 0.1);
  return aMax * (free - (sStar / g) * (sStar / g));
}

interface Neighbor {
  gap: number;
  speed: number;
}

interface Body {
  s: number;
  length: number;
  speed: number;
  lanes: number[];
  id: number;
}

function bodiesFor(vehicles: readonly TrafficVehicle[], ego: EgoFootprint): Body[] {
  const bodies: Body[] = vehicles.map((v) => ({
    s: v.s,
    length: v.lengthM,
    speed: v.speedMps,
    id: v.id,
    lanes: v.lane === v.targetLane ? [v.lane] : [v.lane, v.targetLane],
  }));
  bodies.push({ s: ego.s, length: ego.lengthM, speed: ego.speedMps, id: -1, lanes: occupiedLanes(ego.d, ego.widthM) });
  return bodies;
}

function leaderIn(bodies: readonly Body[], selfId: number, s: number, length: number, lane: number): Neighbor {
  let best: Neighbor = { gap: Infinity, speed: 0 };
  for (const b of bodies) {
    if (b.id === selfId || !b.lanes.includes(lane) || b.s <= s) continue;
    const gap = b.s - s - (b.length + length) / 2;
    if (gap < best.gap) best = { gap, speed: b.speed };
  }
  return best;
}

function followerIn(bodies: readonly Body[], selfId: number, s: number, length: number, lane: number): Neighbor {
  let best: Neighbor = { gap: Infinity, speed: 0 };
  for (const b of bodies) {
    if (b.id === selfId || !b.lanes.includes(lane) || b.s >= s) continue;
    const gap = s - b.s - (b.length + length) / 2;
    if (gap < best.gap) best = { gap, speed: b.speed };
  }
  return best;
}

function desiredSpeed(v: Pick<TrafficVehicle, 's' | 'speedFactor' | 'lane'>): number {
  const limit = kphToMps(road.speedLimitAt(v.s));
  // Faixa da esquerda um pouco mais rápida, da direita mais lenta (comportamento típico).
  const laneBias = [1.05, 1.0, 0.95][v.lane] ?? 1;
  return limit * v.speedFactor * laneBias;
}

function spawnVehicle(rng: Rng, id: number, s: number, lane: number, speedScale = 1): TrafficVehicle {
  const type = weightedPick(rng, TYPE_WEIGHTS);
  const p = PROFILES[type];
  // Veículos pesados preferem a faixa da direita.
  const finalLane = (type === 'truck' || type === 'bus') && rng() < 0.75 ? LANE_COUNT - 1 : lane;
  const speedFactor = randRange(rng, p.speedFactor[0], p.speedFactor[1]);
  const base: TrafficVehicle = {
    id,
    type,
    color: pick(rng, COLORS),
    lengthM: p.length,
    widthM: p.width,
    s,
    d: laneCenterD(finalLane) + randRange(rng, -0.18, 0.18),
    lane: finalLane,
    targetLane: finalLane,
    laneChangeProgress: 0,
    speedMps: 0,
    speedFactor,
    desiredSpeedMps: 0,
    accelMps2: 0,
    brakeLights: false,
    blinker: 'off',
    laneChangeCooldownS: randRange(rng, 3, 10),
    stoppedTimerS: 0,
  };
  base.desiredSpeedMps = desiredSpeed(base);
  base.speedMps = base.desiredSpeedMps * speedScale;
  return base;
}

function laneIsFree(vehicles: readonly TrafficVehicle[], ego: EgoFootprint, s: number, lane: number, clearance: number): boolean {
  for (const v of vehicles) {
    if ((v.lane === lane || v.targetLane === lane) && Math.abs(v.s - s) < clearance) return false;
  }
  if (occupiedLanes(ego.d, ego.widthM).includes(lane) && Math.abs(ego.s - s) < clearance * 2) return false;
  return true;
}

export function targetTrafficCount(density: number): number {
  return Math.round(clamp(density, 0, 1) * MAX_TRAFFIC);
}

/** Popula a janela ao redor do ego. */
export function initTraffic(rng: Rng, ego: EgoFootprint, density: number, firstId: number): { vehicles: TrafficVehicle[]; nextId: number } {
  const vehicles: TrafficVehicle[] = [];
  let id = firstId;
  const count = targetTrafficCount(density);
  let attempts = 0;
  while (vehicles.length < count && attempts < count * 30) {
    attempts++;
    const s = ego.s + randRange(rng, -TRAFFIC_WINDOW_BEHIND_M + 30, TRAFFIC_WINDOW_AHEAD_M - 60);
    const lane = Math.floor(rng() * LANE_COUNT);
    if (!laneIsFree(vehicles, ego, s, lane, 32)) continue;
    vehicles.push(spawnVehicle(rng, id++, s, lane));
  }
  return { vehicles, nextId: id };
}

export interface TrafficStepResult {
  vehicles: TrafficVehicle[];
  nextId: number;
}

/** Avança o tráfego `dt` segundos. Função pura (exceto pelo consumo do RNG). */
export function stepTraffic(
  vehicles: readonly TrafficVehicle[],
  ego: EgoFootprint,
  density: number,
  nextId: number,
  dt: number,
  rng: Rng,
): TrafficStepResult {
  const bodies = bodiesFor(vehicles, ego);
  let id = nextId;
  const out: TrafficVehicle[] = [];

  for (const v of vehicles) {
    const p = PROFILES[v.type];
    const desired = desiredSpeed(v);
    const lanesNow = v.lane === v.targetLane ? [v.lane] : [v.lane, v.targetLane];
    let lead: Neighbor = { gap: Infinity, speed: 0 };
    for (const lane of lanesNow) {
      const l = leaderIn(bodies, v.id, v.s, v.lengthM, lane);
      if (l.gap < lead.gap) lead = l;
    }
    let accel = idmAcceleration(v.speedMps, desired, lead.gap, v.speedMps - lead.speed, p.aMax, p.bComfort, p.headway);
    accel = clamp(accel, -8, p.aMax);
    const speed = Math.max(0, v.speedMps + accel * dt);
    const s = v.s + (v.speedMps + speed) * 0.5 * dt;

    let lane = v.lane;
    let targetLane = v.targetLane;
    let progress = v.laneChangeProgress;
    let blinker: TurnSignal = v.blinker;
    let cooldown = Math.max(0, v.laneChangeCooldownS - dt);

    if (lane !== targetLane) {
      progress += dt / p.laneChangeS;
      if (progress >= 1) {
        lane = targetLane;
        progress = 0;
        blinker = 'off';
        cooldown = randRange(rng, 6, 14);
      }
    } else if (cooldown <= 0) {
      cooldown = randRange(rng, 1.2, 3.0);
      const candidates: { lane: number; gain: number }[] = [];
      const ownLead = leaderIn(bodies, v.id, v.s, v.lengthM, lane);
      const blocked = ownLead.gap < 80 && ownLead.speed < desired - 2.0;
      for (const delta of [-1, 1]) {
        const tl = lane + delta;
        if (tl < 0 || tl >= LANE_COUNT) continue;
        const tLead = leaderIn(bodies, v.id, v.s, v.lengthM, tl);
        const tFollow = followerIn(bodies, v.id, v.s, v.lengthM, tl);
        const safeAhead = tLead.gap > Math.max(14, v.speedMps * 0.9);
        const followerDecel = Number.isFinite(tFollow.gap)
          ? idmAcceleration(tFollow.speed, tFollow.speed + 1, tFollow.gap, tFollow.speed - v.speedMps, 1.5, 2.2, 1.3)
          : 0;
        const safeBehind = tFollow.gap > Math.max(10, tFollow.speed * 0.8) && followerDecel > -3;
        if (!safeAhead || !safeBehind) continue;
        const ownAcc = idmAcceleration(v.speedMps, desired, ownLead.gap, v.speedMps - ownLead.speed, p.aMax, p.bComfort, p.headway);
        const newAcc = idmAcceleration(v.speedMps, desired, tLead.gap, v.speedMps - tLead.speed, p.aMax, p.bComfort, p.headway);
        let gain = newAcc - ownAcc;
        // Regra de manter-se à direita: viés para a direita quando a faixa está livre.
        if (delta === 1) gain += tLead.gap > 90 ? 0.35 : 0;
        if (delta === -1 && !blocked) gain -= 0.4;
        if (gain > 0.25) candidates.push({ lane: tl, gain });
      }
      if (candidates.length > 0) {
        candidates.sort((a, b) => b.gain - a.gain);
        targetLane = candidates[0].lane;
        progress = 0;
        blinker = targetLane < lane ? 'left' : 'right';
      }
    }

    const fromD = laneCenterD(lane);
    const d = lane === targetLane ? lerp(v.d, fromD, clamp(dt * 0.4, 0, 1)) : lerp(fromD, laneCenterD(targetLane), smoothstep(0, 1, progress));

    const next: TrafficVehicle = {
      ...v,
      s,
      d,
      lane,
      targetLane,
      laneChangeProgress: progress,
      speedMps: speed,
      desiredSpeedMps: desired,
      accelMps2: accel,
      brakeLights: accel < -0.9 || (speed < 0.3 && lead.gap < 15),
      blinker,
      laneChangeCooldownS: cooldown,
      stoppedTimerS: speed < 0.2 ? v.stoppedTimerS + dt : 0,
    };

    // Reposicionamento na janela móvel (reciclagem).
    if (next.s < ego.s - TRAFFIC_WINDOW_BEHIND_M) {
      const laneR = Math.floor(rng() * LANE_COUNT);
      const sR = ego.s + TRAFFIC_WINDOW_AHEAD_M - randRange(rng, 20, 90);
      if (laneIsFree(out, ego, sR, laneR, 35)) {
        out.push(spawnVehicle(rng, id++, sR, laneR, 0.92));
        continue;
      }
    } else if (next.s > ego.s + TRAFFIC_WINDOW_AHEAD_M) {
      const laneR = Math.floor(rng() * LANE_COUNT);
      const sR = ego.s - TRAFFIC_WINDOW_BEHIND_M + randRange(rng, 10, 40);
      if (laneIsFree(out, ego, sR, laneR, 40)) {
        out.push(spawnVehicle(rng, id++, sR, laneR, 0.95));
        continue;
      }
    }
    out.push(next);
  }

  // Ajuste de densidade: adiciona/remove gradualmente.
  const target = targetTrafficCount(density);
  if (out.length > target) {
    // Remove o mais distante do ego.
    let worst = 0;
    for (let i = 1; i < out.length; i++) {
      if (Math.abs(out[i].s - ego.s) > Math.abs(out[worst].s - ego.s)) worst = i;
    }
    out.splice(worst, 1);
  } else if (out.length < target && rng() < dt * 2) {
    const ahead = rng() < 0.6;
    const sN = ahead ? ego.s + TRAFFIC_WINDOW_AHEAD_M - randRange(rng, 10, 80) : ego.s - TRAFFIC_WINDOW_BEHIND_M + randRange(rng, 10, 40);
    const laneN = Math.floor(rng() * LANE_COUNT);
    if (laneIsFree(out, ego, sN, laneN, 40)) out.push(spawnVehicle(rng, id++, sN, laneN, ahead ? 0.9 : 1));
  }

  return { vehicles: out, nextId: id };
}
