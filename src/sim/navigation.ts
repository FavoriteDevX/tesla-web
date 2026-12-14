// Navigation over the simulated highway: deterministic points of interest (chargers,
// cities, service areas), route metrics (distance, ETA from speed limits,
// predicted arrival SoC) and turn-by-turn instructions.

import { VEHICLE_SPEC as SPEC } from '@/config/vehicleSpec';
import { hash01 } from './random';
import { RIGHT_SHOULDER_M, ROAD_HALF_WIDTH_M, road } from './road';
import { G, kphToMps } from './math';

export type PoiKind = 'charger' | 'city' | 'service';

export interface Poi {
  id: string;
  kind: PoiKind;
  name: string;
  subtitle: string;
  s: number;
  /** Road side (d) where the exit is. */
  d: number;
  stalls?: number;
  maxKw?: number;
}

const CITY_NAMES = [
  'Aurora Falls', 'Clearport', 'Saint Helena', 'Fairfield', 'New Hope', 'Golden Ridge',
  'Bonita Lake', 'Green Hills', 'Serene River', 'Bellevue', 'Whitestone', 'Sun Valley',
  'North Bend', 'Paradise Heights', 'Clear Creek', 'Blue Hill',
];
const CHARGER_NAMES = ['Ironwood Stop', 'Cedar Station', 'Maple Point', 'Oak Plaza', 'Birch Station', 'Pine Stop', 'Willow Station', 'Redwood Point'];

const CITY_SPACING = 17_000;
const CHARGER_SPACING = 36_000;
const SERVICE_SPACING = 23_000;
const EXIT_D = -(ROAD_HALF_WIDTH_M + RIGHT_SHOULDER_M + 6);

function cityAt(k: number): Poi {
  const s = 6_000 + k * CITY_SPACING + hash01(k, 0xc17) * 7_000;
  return {
    id: `city-${k}`,
    kind: 'city',
    name: CITY_NAMES[k % CITY_NAMES.length] + (k >= CITY_NAMES.length ? ` ${Math.floor(k / CITY_NAMES.length) + 1}` : ''),
    subtitle: `Exit at km ${Math.round(s / 1000)}`,
    s,
    d: EXIT_D,
  };
}

function chargerAt(k: number): Poi {
  const s = 9_000 + k * CHARGER_SPACING + hash01(k, 0xca7) * 9_000;
  const stalls = 8 + Math.floor(hash01(k, 0x57a) * 4) * 4;
  return {
    id: `charger-${k}`,
    kind: 'charger',
    name: `${CHARGER_NAMES[k % CHARGER_NAMES.length]} — km ${Math.round(s / 1000)}`,
    subtitle: `Fast charger · ${stalls} stalls · up to 250 kW`,
    s,
    d: EXIT_D,
    stalls,
    maxKw: 250,
  };
}

function serviceAt(k: number): Poi {
  const s = 14_000 + k * SERVICE_SPACING + hash01(k, 0x5e2) * 5_000;
  return { id: `service-${k}`, kind: 'service', name: `Service area km ${Math.round(s / 1000)}`, subtitle: 'Restaurant · restrooms · coffee', s, d: EXIT_D };
}

function inRange(gen: (k: number) => Poi, spacing: number, s0: number, s1: number): Poi[] {
  const out: Poi[] = [];
  const k0 = Math.max(0, Math.floor(s0 / spacing) - 1);
  const k1 = Math.ceil(s1 / spacing) + 1;
  for (let k = k0; k <= k1; k++) {
    const p = gen(k);
    if (p.s >= s0 && p.s <= s1) out.push(p);
  }
  return out;
}

export function poisInRange(s0: number, s1: number, kinds: readonly PoiKind[] = ['charger', 'city', 'service']): Poi[] {
  const out: Poi[] = [];
  if (kinds.includes('charger')) out.push(...inRange(chargerAt, CHARGER_SPACING, s0, s1));
  if (kinds.includes('city')) out.push(...inRange(cityAt, CITY_SPACING, s0, s1));
  if (kinds.includes('service')) out.push(...inRange(serviceAt, SERVICE_SPACING, s0, s1));
  return out.sort((a, b) => a.s - b.s);
}

export function findPoi(id: string): Poi | null {
  const [kind, raw] = id.split('-');
  const k = Number(raw);
  if (!Number.isFinite(k)) return null;
  if (kind === 'city') return cityAt(k);
  if (kind === 'charger') return chargerAt(k);
  if (kind === 'service') return serviceAt(k);
  return null;
}

/** Text search (accent- and case-insensitive) among the POIs ahead. */
export function searchPois(query: string, fromS: number, rangeM = 250_000): Poi[] {
  const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const q = norm(query.trim());
  const all = poisInRange(fromS, fromS + rangeM);
  if (!q) return all.filter((p) => p.kind !== 'service').slice(0, 8);
  const words = q.split(/\s+/);
  return all.filter((p) => words.every((w) => norm(`${p.name} ${p.subtitle} ${p.kind === 'charger' ? 'charger charging supercharger' : ''}`).includes(w))).slice(0, 12);
}

/** Steady-state consumption (Wh/km) at a constant speed, including auxiliary loads. */
export function steadyStateWhPerKm(speedMps: number, auxKw: number): number {
  const v = Math.max(speedMps, 1);
  const force = 0.5 * SPEC.airDensityKgM3 * SPEC.dragCoefficient * SPEC.frontalAreaM2 * v * v + SPEC.rollingResistance * SPEC.massKg * G;
  const wheelW = force * v;
  const batteryW = wheelW / SPEC.drivetrainEfficiency + auxKw * 1000;
  return batteryW / v / 3.6;
}

export interface RouteInfo {
  remainingM: number;
  etaS: number;
  energyKwh: number;
  arrivalSocPercent: number;
  instruction: string;
  instructionDistanceM: number;
  arrived: boolean;
  passed: boolean;
  /** Precondition the battery (destination is a fast charger less than 40 km away). */
  precondition: boolean;
}

export function computeRoute(dest: Poi, egoS: number, socPercent: number, usableKwh: number, auxKw: number): RouteInfo {
  const remainingM = dest.s - egoS;
  if (remainingM < -150) {
    return { remainingM, etaS: 0, energyKwh: 0, arrivalSocPercent: socPercent, instruction: 'Destination is behind you — turn around at the next exit', instructionDistanceM: 0, arrived: false, passed: true, precondition: false };
  }
  // Integrate 1 km stretches with each zone speed limit (95% of the limit).
  let etaS = 0;
  let energyWh = 0;
  const step = 1000;
  for (let s = egoS; s < dest.s; s += step) {
    const len = Math.min(step, dest.s - s);
    const v = kphToMps(road.speedLimitAt(s)) * 0.95;
    etaS += len / v;
    energyWh += (steadyStateWhPerKm(v, auxKw) * len) / 1000;
  }
  const exitM = Math.max(0, remainingM - 400);
  let instruction: string;
  let instructionDistanceM: number;
  if (remainingM <= 80) {
    instruction = `You have arrived: ${dest.name}`;
    instructionDistanceM = 0;
  } else if (remainingM < 2_400) {
    instruction = exitM > 0 ? `Take the exit on the right — ${dest.name}` : `Destination on the right — ${dest.name}`;
    instructionDistanceM = exitM > 0 ? exitM : remainingM;
  } else {
    instruction = 'Continue on the highway';
    instructionDistanceM = remainingM - 2_000;
  }
  return {
    remainingM,
    etaS,
    energyKwh: energyWh / 1000,
    arrivalSocPercent: socPercent - (energyWh / 1000 / usableKwh) * 100,
    instruction,
    instructionDistanceM,
    arrived: remainingM <= 80,
    passed: false,
    precondition: dest.kind === 'charger' && remainingM > 0 && remainingM < 40_000,
  };
}

/** Closest charger ahead that can be reached with a reserve ≥ `reservePercent`. */
export function suggestCharger(egoS: number, socPercent: number, usableKwh: number, auxKw: number, reservePercent = 10): Poi | null {
  const chargers = poisInRange(egoS + 500, egoS + 400_000, ['charger']);
  let best: Poi | null = null;
  for (const c of chargers) {
    const r = computeRoute(c, egoS, socPercent, usableKwh, auxKw);
    if (r.arrivalSocPercent >= reservePercent) best = c;
    else break;
  }
  return best ?? chargers[0] ?? null;
}

export function formatDistance(m: number, units: 'metric' | 'imperial' = 'metric'): string {
  if (units === 'imperial') {
    const mi = m / 1609.344;
    return mi < 0.2 ? `${Math.round(m * 3.281 / 50) * 50} ft` : `${mi.toFixed(mi < 10 ? 1 : 0)} mi`;
  }
  if (m < 1000) return `${Math.max(0, Math.round(m / 10) * 10)} m`;
  return `${(m / 1000).toFixed(m < 10_000 ? 1 : 0)} km`;
}

export function formatDuration(s: number): string {
  const min = Math.round(s / 60);
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`;
}
