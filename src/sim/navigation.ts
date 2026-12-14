// Navegação sobre a rodovia simulada: pontos de interesse determinísticos (carregadores,
// cidades, áreas de serviço), métricas de rota (distância, ETA pelos limites de velocidade,
// SoC previsto na chegada) e instruções turn-by-turn.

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
  /** Lado da via (d) onde o acesso fica. */
  d: number;
  stalls?: number;
  maxKw?: number;
}

const CITY_NAMES = [
  'Vila Aurora', 'Porto Claro', 'Santa Helena', 'Campo Alegre', 'Nova Esperança', 'Serra Dourada',
  'Lagoa Bonita', 'Monte Verde', 'Rio Sereno', 'Bela Vista', 'Pedra Branca', 'Vale do Sol',
  'São Bento do Norte', 'Alto Paraíso', 'Ribeirão Claro', 'Colina Azul',
];
const CHARGER_NAMES = ['Parada Ipê', 'Estação Cerrado', 'Ponto Jatobá', 'Posto Aroeira', 'Estação Buriti', 'Parada Cedro', 'Estação Paineira', 'Ponto Jequitibá'];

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
    subtitle: `Saída km ${Math.round(s / 1000)}`,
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
    subtitle: `Carregador rápido · ${stalls} vagas · até 250 kW`,
    s,
    d: EXIT_D,
    stalls,
    maxKw: 250,
  };
}

function serviceAt(k: number): Poi {
  const s = 14_000 + k * SERVICE_SPACING + hash01(k, 0x5e2) * 5_000;
  return { id: `service-${k}`, kind: 'service', name: `Área de serviço km ${Math.round(s / 1000)}`, subtitle: 'Restaurante · banheiros · café', s, d: EXIT_D };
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

/** Busca textual (sem acento, sem caixa) entre os POIs à frente. */
export function searchPois(query: string, fromS: number, rangeM = 250_000): Poi[] {
  const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const q = norm(query.trim());
  const all = poisInRange(fromS, fromS + rangeM);
  if (!q) return all.filter((p) => p.kind !== 'service').slice(0, 8);
  const words = q.split(/\s+/);
  return all.filter((p) => words.every((w) => norm(`${p.name} ${p.subtitle} ${p.kind === 'charger' ? 'carregador carga supercharger' : ''}`).includes(w))).slice(0, 12);
}

/** Consumo em regime permanente (Wh/km) a uma velocidade constante, com cargas auxiliares. */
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
  /** Pré-condicionar a bateria (destino é carregador rápido a menos de 40 km). */
  precondition: boolean;
}

export function computeRoute(dest: Poi, egoS: number, socPercent: number, usableKwh: number, auxKw: number): RouteInfo {
  const remainingM = dest.s - egoS;
  if (remainingM < -150) {
    return { remainingM, etaS: 0, energyKwh: 0, arrivalSocPercent: socPercent, instruction: 'Destino ficou para trás — retorne na próxima saída', instructionDistanceM: 0, arrived: false, passed: true, precondition: false };
  }
  // Integra trechos de 1 km com o limite de velocidade de cada zona (95% do limite).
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
    instruction = `Você chegou: ${dest.name}`;
    instructionDistanceM = 0;
  } else if (remainingM < 2_400) {
    instruction = exitM > 0 ? `Pegue a saída à direita — ${dest.name}` : `Destino à direita — ${dest.name}`;
    instructionDistanceM = exitM > 0 ? exitM : remainingM;
  } else {
    instruction = 'Siga pela rodovia';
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

/** Carregador mais próximo à frente que deixa chegar com reserva ≥ `reservePercent`. */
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
