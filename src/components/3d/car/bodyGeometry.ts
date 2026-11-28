// Geometria procedural da carroceria (fastback sedã, desenho próprio).
// Superfície paramétrica P(u, q): u = metros desde o para-choque dianteiro (0..L),
// q = índice ao longo da meia-seção (0 = centro inferior … TOP = centro do teto).
// A grade completa é "loftada" uma vez; carroceria, vidros, portas, frunk e porta-malas
// são recortes (buckets) da mesma grade — encaixam sem frestas e abrem pelo pivô.

import * as THREE from 'three';
import { VEHICLE_SPEC as SPEC } from '@/config/vehicleSpec';

// ------------------------------------------------------------------ perfis

type Table = readonly (readonly [number, number])[];

/** Interpolação cúbica de Hermite com tangentes por diferenças finitas (Catmull-Rom não uniforme). */
function smooth(table: Table, x: number): number {
  const n = table.length;
  if (x <= table[0][0]) return table[0][1];
  if (x >= table[n - 1][0]) return table[n - 1][1];
  let i = 0;
  while (i < n - 2 && x > table[i + 1][0]) i++;
  const [x0, y0] = table[i];
  const [x1, y1] = table[i + 1];
  const h = x1 - x0;
  const slope = (a: number) => {
    if (a <= 0) return (table[1][1] - table[0][1]) / (table[1][0] - table[0][0]);
    if (a >= n - 1) return (table[n - 1][1] - table[n - 2][1]) / (table[n - 1][0] - table[n - 2][0]);
    return (table[a + 1][1] - table[a - 1][1]) / (table[a + 1][0] - table[a - 1][0]);
  };
  const m0 = slope(i) * h;
  const m1 = slope(i + 1) * h;
  const t = (x - x0) / h;
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * m1;
}

const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export const BODY_LENGTH = SPEC.lengthM;
export const FRONT_AXLE_U = SPEC.frontOverhangM + 0.02;
export const REAR_AXLE_U = FRONT_AXLE_U + SPEC.wheelbaseM;
/** u → z local (origem no centro do entre-eixos; frente em −Z). */
export const uToZ = (u: number): number => u - (FRONT_AXLE_U + SPEC.wheelbaseM / 2);

const TOP_LINE: Table = [
  [0.0, 0.52], [0.06, 0.62], [0.18, 0.7], [0.45, 0.78], [0.9, 0.845], [1.4, 0.895], [1.7, 0.925],
  [2.1, 1.17], [2.45, 1.36], [2.75, 1.43], [3.05, 1.44], [3.4, 1.39], [3.8, 1.24], [4.15, 1.05],
  [4.4, 1.005], [4.58, 0.995], [4.68, 0.94], [4.72, 0.82],
];
const BOTTOM_LINE: Table = [[0, 0.32], [0.12, 0.24], [0.5, 0.18], [1.0, 0.16], [3.8, 0.16], [4.4, 0.24], [4.72, 0.44]];
const SHOULDER_LINE: Table = [
  [0, 0.5], [0.1, 0.6], [0.4, 0.72], [0.9, 0.8], [1.5, 0.87], [1.8, 0.9], [2.6, 0.95], [3.4, 0.98],
  [3.8, 0.99], [4.2, 0.985], [4.5, 0.96], [4.65, 0.92], [4.72, 0.8],
];
const HALF_WIDTH: Table = [
  [0, 0.5], [0.08, 0.66], [0.2, 0.78], [0.4, 0.86], [0.7, 0.905], [1.2, 0.92], [2.4, 0.925],
  [3.6, 0.93], [4.1, 0.92], [4.4, 0.89], [4.58, 0.84], [4.68, 0.78], [4.72, 0.7],
];

export const WINDSHIELD_U = 1.7;
export const REAR_GLASS_END_U = 4.15;
const ARCH_RADIUS = 0.39;

// ------------------------------------------------------------------ seção

const N_BOTTOM = 4;
const N_CORNER = 4;
const N_SIDE = 9;
const N_SHOULDER = 4;
const N_UPPER = 14;
export const HALF_COUNT = N_BOTTOM + N_CORNER + N_SIDE + N_SHOULDER + N_UPPER; // 35
export const IDX_ROCKER = N_BOTTOM + N_CORNER; // 8
export const IDX_SIDE_END = IDX_ROCKER + N_SIDE; // 17
export const IDX_BELT = IDX_SIDE_END + N_SHOULDER; // 21
export const IDX_TOP = HALF_COUNT - 1; // 34
export const IDX_WINDOW_TOP = IDX_BELT + 8; // 29

function cabinFactor(u: number): number {
  return sstep(1.55, 1.95, u) * (1 - sstep(3.95, 4.25, u));
}

function archHeight(u: number): number {
  let y = -Infinity;
  for (const ua of [FRONT_AXLE_U, REAR_AXLE_U]) {
    const dx = u - ua;
    if (Math.abs(dx) < ARCH_RADIUS) y = Math.max(y, SPEC.wheelRadiusM + Math.sqrt(ARCH_RADIUS * ARCH_RADIUS - dx * dx));
  }
  return y;
}

function endScale(u: number): number {
  const ef = 0.22;
  const er = 0.14;
  const p = 2.0;
  if (u < ef) return Math.pow(1 - Math.pow(1 - u / ef, p), 1 / p);
  const ur = BODY_LENGTH - u;
  if (ur < er) return Math.pow(1 - Math.pow(1 - Math.max(ur, 0) / er, p), 1 / p);
  return 1;
}

/** Meia-seção (lado direito, x ≥ 0) na estação u: HALF_COUNT pontos [x, y]. */
export function halfSection(u: number): Float64Array {
  const pts = new Float64Array(HALF_COUNT * 2);
  const zb = smooth(BOTTOM_LINE, u);
  const zs = smooth(SHOULDER_LINE, u);
  const top = Math.max(smooth(TOP_LINE, u), zs + 0.015);
  const w = smooth(HALF_WIDTH, u);
  const cab = cabinFactor(u);
  const inset = 0.13 * cab;
  // Expoente da superelipse superior: capô mais plano, estufa com laterais mais verticais.
  const n = 3.4 + 0.5 * cab;
  const span = Math.max(zs - zb, 0.05);
  const rc = Math.min(0.1, 0.3 * span);
  const rs = Math.min(0.05, 0.25 * span);
  const wSide = 0.975 * w;
  const xb = wSide - rc;
  const ys0 = zs - rs;
  const wUp = w * (0.975 - inset);
  let k = 0;
  const put = (x: number, y: number) => {
    pts[k * 2] = x;
    pts[k * 2 + 1] = y;
    k++;
  };
  for (let i = 0; i < N_BOTTOM; i++) put((i / N_BOTTOM) * xb, zb);
  for (let i = 0; i < N_CORNER; i++) {
    const a = -Math.PI / 2 + (i / N_CORNER) * (Math.PI / 2);
    put(xb + rc * Math.cos(a), zb + rc + rc * Math.sin(a));
  }
  for (let i = 0; i < N_SIDE; i++) {
    const tau = i / N_SIDE;
    put(wSide + 0.025 * w * Math.sin(Math.PI * tau), zb + rc + tau * (ys0 - zb - rc));
  }
  for (let i = 0; i < N_SHOULDER; i++) {
    const a = (i / N_SHOULDER) * (Math.PI / 2);
    put(wSide + (wUp - wSide) * (1 - Math.cos(a)), ys0 + rs * Math.sin(a));
  }
  const h = top - zs;
  for (let i = 0; i < N_UPPER; i++) {
    const phi = (i / (N_UPPER - 1)) * (Math.PI / 2);
    const c = Math.pow(Math.cos(phi), 2 / n);
    const s = Math.pow(Math.sin(phi), 2 / n);
    put(wUp * (i === N_UPPER - 1 ? 0 : c), zs + h * s);
  }
  // Fechamento das extremidades (nariz e traseira) e recorte das caixas de roda.
  const f = endScale(u);
  const fv = Math.sqrt(f);
  const yc = (zb + top) / 2;
  const arch = archHeight(u);
  for (let i = 0; i < HALF_COUNT; i++) {
    pts[i * 2] *= f;
    let y = yc + (pts[i * 2 + 1] - yc) * fv;
    if (i < IDX_SIDE_END && y < arch) y = arch;
    pts[i * 2 + 1] = y;
  }
  return pts;
}

// ------------------------------------------------------------------ grade

export const STATIONS = 124;
export const RING = HALF_COUNT * 2 - 2;

/** Índice da meia-seção e lado para um índice de anel. */
export function ringToHalf(j: number): { q: number; side: 1 | -1 } {
  if (j < HALF_COUNT) return { q: j, side: 1 };
  return { q: RING - j, side: -1 };
}

export interface BodyGrid {
  positions: Float32Array;
  normals: Float32Array;
  stationU: Float64Array;
}

let cachedGrid: BodyGrid | null = null;

export function buildBodyGrid(): BodyGrid {
  if (cachedGrid) return cachedGrid;
  const positions = new Float32Array(STATIONS * RING * 3);
  const stationU = new Float64Array(STATIONS);
  for (let i = 0; i < STATIONS; i++) {
    const t = i / (STATIONS - 1);
    // Mais estações nas extremidades (curvatura maior): du/dt = 1 − 0,45·cos(2πt).
    const u = BODY_LENGTH * (t - (0.45 * Math.sin(2 * Math.PI * t)) / (2 * Math.PI));
    stationU[i] = Math.min(BODY_LENGTH, Math.max(0, u));
    const sec = halfSection(stationU[i]);
    const z = uToZ(stationU[i]);
    for (let j = 0; j < RING; j++) {
      const { q, side } = ringToHalf(j);
      const o = (i * RING + j) * 3;
      positions[o] = side * sec[q * 2];
      positions[o + 1] = sec[q * 2 + 1];
      positions[o + 2] = z;
    }
  }
  // Normais suaves a partir da malha completa.
  const index: number[] = [];
  for (let i = 0; i < STATIONS - 1; i++) {
    for (let j = 0; j < RING; j++) {
      const a = i * RING + j;
      const b = (i + 1) * RING + j;
      const c = i * RING + ((j + 1) % RING);
      const d = (i + 1) * RING + ((j + 1) % RING);
      index.push(a, c, b, c, d, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const normals = (g.getAttribute('normal') as THREE.BufferAttribute).array as Float32Array;
  cachedGrid = { positions, normals: new Float32Array(normals), stationU };
  g.dispose();
  return cachedGrid;
}

// ------------------------------------------------------------------ buckets

export type PanelId =
  | 'body'
  | 'glass'
  | 'doorFrontLeft'
  | 'doorFrontRight'
  | 'doorRearLeft'
  | 'doorRearRight'
  | 'doorGlassFrontLeft'
  | 'doorGlassFrontRight'
  | 'doorGlassRearLeft'
  | 'doorGlassRearRight'
  | 'frunk'
  | 'trunk';

export const DOOR_RANGES = {
  front: [1.74, 2.8],
  rear: [2.8, 3.46],
} as const;
export const FRUNK_RANGE = [0.3, 1.66] as const;
export const TRUNK_RANGE = [4.17, 4.66] as const;

function bucketFor(uMid: number, q: number, side: 1 | -1): PanelId {
  const sideName = side === 1 ? 'Right' : 'Left';
  for (const [key, [u0, u1]] of Object.entries(DOOR_RANGES)) {
    if (uMid > u0 && uMid < u1 && q > IDX_ROCKER && q < IDX_WINDOW_TOP) {
      const pos = key === 'front' ? 'Front' : 'Rear';
      return (q >= IDX_BELT ? `doorGlass${pos}${sideName}` : `door${pos}${sideName}`) as PanelId;
    }
  }
  if (q >= IDX_BELT - 1) {
    if (uMid > FRUNK_RANGE[0] && uMid < FRUNK_RANGE[1]) return 'frunk';
    if (uMid > TRUNK_RANGE[0] && uMid < TRUNK_RANGE[1]) return 'trunk';
  }
  if (q >= IDX_BELT && uMid > WINDSHIELD_U && uMid < REAR_GLASS_END_U) return 'glass';
  return 'body';
}

/** Gera uma BufferGeometry por painel; `pivots` desloca os vértices para o pivô do painel. */
export function buildPanels(pivots: Partial<Record<PanelId, THREE.Vector3>>): Record<PanelId, THREE.BufferGeometry> {
  const grid = buildBodyGrid();
  const buckets = new Map<PanelId, { map: Map<number, number>; pos: number[]; nor: number[]; idx: number[] }>();
  const get = (id: PanelId) => {
    let b = buckets.get(id);
    if (!b) {
      b = { map: new Map(), pos: [], nor: [], idx: [] };
      buckets.set(id, b);
    }
    return b;
  };
  const vert = (id: PanelId, gi: number) => {
    const b = get(id);
    let local = b.map.get(gi);
    if (local === undefined) {
      local = b.pos.length / 3;
      const p = pivots[id];
      b.pos.push(grid.positions[gi * 3] - (p?.x ?? 0), grid.positions[gi * 3 + 1] - (p?.y ?? 0), grid.positions[gi * 3 + 2] - (p?.z ?? 0));
      b.nor.push(grid.normals[gi * 3], grid.normals[gi * 3 + 1], grid.normals[gi * 3 + 2]);
      b.map.set(gi, local);
    }
    return local;
  };
  for (let i = 0; i < STATIONS - 1; i++) {
    const uMid = (grid.stationU[i] + grid.stationU[i + 1]) / 2;
    for (let j = 0; j < RING; j++) {
      const jn = (j + 1) % RING;
      const h0 = ringToHalf(j);
      const h1 = ringToHalf(jn);
      const q = Math.min(h0.q, h1.q);
      const side = j < HALF_COUNT - 1 ? 1 : -1;
      const id = bucketFor(uMid, q, side);
      const a = vert(id, i * RING + j);
      const b = vert(id, (i + 1) * RING + j);
      const c = vert(id, i * RING + jn);
      const d = vert(id, (i + 1) * RING + jn);
      get(id).idx.push(a, c, b, c, d, b);
    }
  }
  const out = {} as Record<PanelId, THREE.BufferGeometry>;
  for (const [id, b] of buckets) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
    g.setIndex(b.idx);
    g.computeBoundingSphere();
    out[id] = g;
  }
  return out;
}

// ------------------------------------------------------------------ amostragem de superfície

/** Ponto da superfície em (u, q fracionário) no lado `side`, deslocado `offset` ao longo da normal. */
export function surfacePoint(u: number, qf: number, side: 1 | -1, offset = 0): THREE.Vector3 {
  const p = rawPoint(u, qf, side);
  if (offset === 0) return p;
  const du = 0.01;
  const pu = rawPoint(Math.min(u + du, BODY_LENGTH), qf, side).sub(rawPoint(Math.max(u - du, 0), qf, side));
  const pq = rawPoint(u, Math.min(qf + 0.05, IDX_TOP), side).sub(rawPoint(u, Math.max(qf - 0.05, 0), side));
  const n = side === 1 ? new THREE.Vector3().crossVectors(pq, pu) : new THREE.Vector3().crossVectors(pu, pq);
  n.normalize();
  return p.addScaledVector(n, offset);
}

function rawPoint(u: number, qf: number, side: 1 | -1): THREE.Vector3 {
  const sec = halfSection(u);
  const q0 = Math.max(0, Math.min(IDX_TOP - 1, Math.floor(qf)));
  const t = Math.min(1, Math.max(0, qf - q0));
  const x = sec[q0 * 2] + (sec[(q0 + 1) * 2] - sec[q0 * 2]) * t;
  const y = sec[q0 * 2 + 1] + (sec[(q0 + 1) * 2 + 1] - sec[q0 * 2 + 1]) * t;
  return new THREE.Vector3(side * x, y, uToZ(u));
}

/**
 * Faixa (ribbon) colada à superfície: percorre u0→u1 e cobre qA(u)→qB(u).
 * Usada para faróis, lanternas e frisos.
 */
export function buildSurfaceRibbon(
  u0: number,
  u1: number,
  qA: (t: number) => number,
  qB: (t: number) => number,
  side: 1 | -1,
  offset = 0.004,
  segU = 18,
  segQ = 3,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segU; i++) {
    const t = i / segU;
    const u = u0 + (u1 - u0) * t;
    for (let k = 0; k <= segQ; k++) {
      const q = qA(t) + (qB(t) - qA(t)) * (k / segQ);
      const p = surfacePoint(u, q, side, offset);
      pos.push(p.x, p.y, p.z);
    }
  }
  const row = segQ + 1;
  for (let i = 0; i < segU; i++) {
    for (let k = 0; k < segQ; k++) {
      const a = i * row + k;
      const b = (i + 1) * row + k;
      if (side === 1) idx.push(a, a + 1, b, a + 1, b + 1, b);
      else idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function halfWidthAt(u: number): number {
  return smooth(HALF_WIDTH, u);
}
export function shoulderAt(u: number): number {
  return smooth(SHOULDER_LINE, u);
}
export function topAt(u: number): number {
  return smooth(TOP_LINE, u);
}
