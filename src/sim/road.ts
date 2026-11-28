// Rodovia procedural infinita e determinística.
// Eixo central definido por curvatura κ(s) linear por trechos (retas, clotoides, arcos),
// integrada a cada 1 m. Convenções: ver CLAUDE.md (d positivo à esquerda, κ > 0 = esquerda).

import { clamp, lerp } from './math';
import { createRng, randRange, weightedPick, type Rng } from './random';

export const LANE_WIDTH_M = 3.6;
export const LANE_COUNT = 3;
export const ROAD_HALF_WIDTH_M = (LANE_WIDTH_M * LANE_COUNT) / 2;
export const LEFT_SHOULDER_M = 1.2;
export const RIGHT_SHOULDER_M = 2.8;
/** Barreira central (New Jersey) à esquerda. */
export const LEFT_BARRIER_D = ROAD_HALF_WIDTH_M + LEFT_SHOULDER_M + 0.5;
/** Defensa metálica à direita, após faixa de grama. */
export const RIGHT_GRASS_M = 3.5;
export const RIGHT_BARRIER_D = -(ROAD_HALF_WIDTH_M + RIGHT_SHOULDER_M + RIGHT_GRASS_M);
export const ROAD_SEED = 0x5eed2026;

const SAMPLE_STEP_M = 1;
const ORIGIN_S = -3000;
const BLOCK_M = 4000;

export function laneCenterD(lane: number): number {
  return ((LANE_COUNT - 1) / 2 - lane) * LANE_WIDTH_M;
}

export function laneFromD(d: number): number {
  return clamp(Math.round((LANE_COUNT - 1) / 2 - d / LANE_WIDTH_M), 0, LANE_COUNT - 1);
}

/** Posição das linhas de faixa (d) da esquerda para a direita, incluindo bordas. */
export function laneLineOffsets(): number[] {
  const lines: number[] = [];
  for (let i = 0; i <= LANE_COUNT; i++) lines.push(ROAD_HALF_WIDTH_M - i * LANE_WIDTH_M);
  return lines;
}

interface CurvatureSegment {
  s0: number;
  length: number;
  k0: number;
  k1: number;
}

export interface SpeedZone {
  s0: number;
  s1: number;
  limitKph: number;
  construction: boolean;
}

export interface RoadSample {
  x: number;
  z: number;
  heading: number;
  curvature: number;
}

export interface RoadCone {
  s: number;
  d: number;
}

export interface RoadSign {
  s: number;
  d: number;
  limitKph: number;
  construction: boolean;
}

export class RoadModel {
  private readonly rng: Rng;
  private segments: CurvatureSegment[] = [];
  private zones: SpeedZone[] = [];
  private xs: number[] = [];
  private zs: number[] = [];
  private headings: number[] = [];
  private generatedTo = ORIGIN_S;
  private zonesTo = 0;
  private segCursor = 0;

  constructor(seed = ROAD_SEED) {
    this.rng = createRng(seed);
    // Trecho reto inicial cobrindo s negativo (permite ré a partir do início).
    this.segments.push({ s0: ORIGIN_S, length: -ORIGIN_S + 600, k0: 0, k1: 0 });
    this.zones.push({ s0: ORIGIN_S, s1: 1800, limitKph: 110, construction: false });
    this.zonesTo = 1800;
    this.xs.push(0);
    this.zs.push(-ORIGIN_S);
    this.headings.push(0);
    this.ensure(BLOCK_M);
  }

  private segmentsEnd(): number {
    const last = this.segments[this.segments.length - 1];
    return last.s0 + last.length;
  }

  private pushSegment(length: number, k0: number, k1: number): void {
    this.segments.push({ s0: this.segmentsEnd(), length, k0, k1 });
  }

  private generateSegments(untilS: number): void {
    while (this.segmentsEnd() < untilS) {
      const r = this.rng;
      this.pushSegment(randRange(r, 250, 900), 0, 0);
      const curves = r() < 0.28 ? 2 : 1;
      let dir = r() < 0.5 ? 1 : -1;
      for (let c = 0; c < curves; c++) {
        const radius = randRange(r, 520, 2300);
        const k = dir / radius;
        const transition = randRange(r, 80, 170);
        this.pushSegment(transition, 0, k);
        this.pushSegment(randRange(r, 140, 560), k, k);
        this.pushSegment(transition, k, 0);
        dir = -dir;
      }
    }
  }

  private generateZones(untilS: number): void {
    while (this.zonesTo < untilS) {
      const r = this.rng;
      if (r() < 0.2) {
        const length = randRange(r, 380, 650);
        this.zones.push({ s0: this.zonesTo, s1: this.zonesTo + length, limitKph: 60, construction: true });
        this.zonesTo += length;
      }
      const length = randRange(r, 1300, 3600);
      const limit = weightedPick(r, [
        [80, 1],
        [100, 2],
        [110, 3],
        [120, 2],
      ] as const);
      this.zones.push({ s0: this.zonesTo, s1: this.zonesTo + length, limitKph: limit, construction: false });
      this.zonesTo += length;
    }
  }

  private segmentIndexAt(s: number): number {
    const segs = this.segments;
    // Busca com cursor (acesso quase sempre sequencial).
    let i = clamp(this.segCursor, 0, segs.length - 1);
    while (i > 0 && s < segs[i].s0) i--;
    while (i < segs.length - 1 && s >= segs[i].s0 + segs[i].length) i++;
    this.segCursor = i;
    return i;
  }

  curvatureAt(s: number): number {
    this.ensure(s + 10);
    const seg = this.segments[this.segmentIndexAt(s)];
    const t = clamp((s - seg.s0) / seg.length, 0, 1);
    return lerp(seg.k0, seg.k1, t);
  }

  /** Garante amostras e zonas geradas até `s`. */
  ensure(s: number): void {
    if (s <= this.generatedTo) return;
    const target = s + BLOCK_M;
    this.generateSegments(target + 200);
    this.generateZones(target + 200);
    let i = this.xs.length - 1;
    let x = this.xs[i];
    let z = this.zs[i];
    let h = this.headings[i];
    let cursorS = ORIGIN_S + i * SAMPLE_STEP_M;
    while (cursorS < target) {
      const kMid = this.curvatureAtRaw(cursorS + SAMPLE_STEP_M / 2);
      const hMid = h + (kMid * SAMPLE_STEP_M) / 2;
      x += -Math.sin(hMid) * SAMPLE_STEP_M;
      z += -Math.cos(hMid) * SAMPLE_STEP_M;
      h += kMid * SAMPLE_STEP_M;
      cursorS += SAMPLE_STEP_M;
      i++;
      this.xs.push(x);
      this.zs.push(z);
      this.headings.push(h);
    }
    this.generatedTo = cursorS;
  }

  private curvatureAtRaw(s: number): number {
    const seg = this.segments[this.segmentIndexAt(s)];
    const t = clamp((s - seg.s0) / seg.length, 0, 1);
    return lerp(seg.k0, seg.k1, t);
  }

  sample(s: number, out?: RoadSample): RoadSample {
    const sc = Math.max(s, ORIGIN_S);
    this.ensure(sc + 2);
    const f = (sc - ORIGIN_S) / SAMPLE_STEP_M;
    const i = Math.floor(f);
    const t = f - i;
    const res = out ?? { x: 0, z: 0, heading: 0, curvature: 0 };
    res.x = lerp(this.xs[i], this.xs[i + 1], t);
    res.z = lerp(this.zs[i], this.zs[i + 1], t);
    res.heading = lerp(this.headings[i], this.headings[i + 1], t);
    res.curvature = this.curvatureAtRaw(sc);
    return res;
  }

  /** Converte coordenadas de Frenet (s, d) para o plano do mundo (x, z). */
  toWorld(s: number, d: number, out?: { x: number; z: number; heading: number }): { x: number; z: number; heading: number } {
    const smp = this.sample(s);
    const res = out ?? { x: 0, z: 0, heading: 0 };
    // Normal esquerda = (−cos θ, sin θ).
    res.x = smp.x - Math.cos(smp.heading) * d;
    res.z = smp.z + Math.sin(smp.heading) * d;
    res.heading = smp.heading;
    return res;
  }

  zoneAt(s: number): SpeedZone {
    this.ensure(s + 10);
    const zones = this.zones;
    let lo = 0;
    let hi = zones.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (zones[mid].s0 <= s) lo = mid;
      else hi = mid - 1;
    }
    return zones[lo];
  }

  speedLimitAt(s: number): number {
    return this.zoneAt(s).limitKph;
  }

  zonesInRange(s0: number, s1: number): SpeedZone[] {
    this.ensure(s1 + 10);
    return this.zones.filter((z) => z.s1 >= s0 && z.s0 <= s1);
  }

  /** Cones da sinalização de obras: linha sobre a borda direita + taper de entrada. */
  conesInRange(s0: number, s1: number): RoadCone[] {
    const cones: RoadCone[] = [];
    for (const zone of this.zonesInRange(s0, s1)) {
      if (!zone.construction) continue;
      const edge = -ROAD_HALF_WIDTH_M - 0.45;
      const start = Math.ceil(Math.max(zone.s0, s0) / 10) * 10;
      for (let s = start; s <= Math.min(zone.s1, s1); s += 10) {
        // Taper: nos primeiros 60 m os cones avançam do acostamento até a borda.
        const taper = clamp((s - zone.s0) / 60, 0, 1);
        cones.push({ s, d: lerp(edge - RIGHT_SHOULDER_M + 0.6, edge, taper) });
      }
    }
    return cones;
  }

  /** Placas de velocidade no início de cada zona e a cada 1 km. */
  signsInRange(s0: number, s1: number): RoadSign[] {
    const signs: RoadSign[] = [];
    const d = -(ROAD_HALF_WIDTH_M + RIGHT_SHOULDER_M + 1.2);
    for (const zone of this.zonesInRange(s0, s1)) {
      for (let s = zone.s0 + 15; s < zone.s1 - 100; s += 1000) {
        if (s >= s0 && s <= s1) signs.push({ s, d, limitKph: zone.limitKph, construction: zone.construction });
      }
    }
    return signs;
  }
}

/** Instância única: a estrada é função determinística de `s` (não pertence ao estado). */
export const road = new RoadModel();
