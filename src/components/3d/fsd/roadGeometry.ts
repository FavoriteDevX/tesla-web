// Construção da geometria de um trecho (chunk) de rodovia em coordenadas locais ao chunk
// (vértices pequenos → precisão float32 mesmo após centenas de km).

import * as THREE from 'three';
import {
  LANE_COUNT,
  LANE_WIDTH_M,
  LEFT_BARRIER_D,
  LEFT_SHOULDER_M,
  RIGHT_BARRIER_D,
  RIGHT_SHOULDER_M,
  ROAD_HALF_WIDTH_M,
  road,
} from '@/sim/road';

export const CHUNK_M = 50;
const STEP_M = 2;
const DASH_M = 3;
const DASH_PERIOD_M = 12;
const LINE_W = 0.14;

export interface ChunkGeometries {
  origin: THREE.Vector3;
  asphalt: THREE.BufferGeometry;
  shoulders: THREE.BufferGeometry;
  terrain: THREE.BufferGeometry;
  whiteLines: THREE.BufferGeometry;
  yellowLines: THREE.BufferGeometry;
  barrier: THREE.BufferGeometry;
  guardrail: THREE.BufferGeometry;
}

class StripBuilder {
  pos: number[] = [];
  idx: number[] = [];
  constructor(private readonly ox: number, private readonly oz: number) {}

  /** Adiciona uma faixa entre os offsets dA (esquerda) e dB (direita) para s ∈ [s0, s1]. */
  strip(s0: number, s1: number, dA: number, dB: number, y: number, step = STEP_M): void {
    const n = Math.max(1, Math.ceil((s1 - s0) / step));
    const base = this.pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const s = s0 + ((s1 - s0) * i) / n;
      const a = road.toWorld(s, dA);
      const b = road.toWorld(s, dB);
      this.pos.push(a.x - this.ox, y, a.z - this.oz, b.x - this.ox, y, b.z - this.oz);
    }
    for (let i = 0; i < n; i++) {
      const a = base + i * 2;
      this.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  /** Parede vertical ao longo de d entre alturas y0 e y1. */
  wall(s0: number, s1: number, d: number, y0: number, y1: number, step = STEP_M): void {
    const n = Math.max(1, Math.ceil((s1 - s0) / step));
    const base = this.pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const s = s0 + ((s1 - s0) * i) / n;
      const p = road.toWorld(s, d);
      this.pos.push(p.x - this.ox, y0, p.z - this.oz, p.x - this.ox, y1, p.z - this.oz);
    }
    for (let i = 0; i < n; i++) {
      const a = base + i * 2;
      this.idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

export function buildChunk(index: number): ChunkGeometries {
  const s0 = index * CHUNK_M;
  const s1 = s0 + CHUNK_M;
  const o = road.toWorld(s0, 0);
  const B = () => new StripBuilder(o.x, o.z);

  const asphalt = B();
  asphalt.strip(s0, s1, ROAD_HALF_WIDTH_M, -ROAD_HALF_WIDTH_M, 0);

  const shoulders = B();
  shoulders.strip(s0, s1, ROAD_HALF_WIDTH_M + LEFT_SHOULDER_M, ROAD_HALF_WIDTH_M, 0);
  shoulders.strip(s0, s1, -ROAD_HALF_WIDTH_M, -ROAD_HALF_WIDTH_M - RIGHT_SHOULDER_M, 0);

  const terrain = B();
  terrain.strip(s0, s1, LEFT_BARRIER_D + 60, LEFT_BARRIER_D, -0.02, 5);
  terrain.strip(s0, s1, -ROAD_HALF_WIDTH_M - RIGHT_SHOULDER_M, RIGHT_BARRIER_D - 60, -0.02, 5);

  const white = B();
  const yellow = B();
  yellow.strip(s0, s1, ROAD_HALF_WIDTH_M - 0.1, ROAD_HALF_WIDTH_M - 0.1 - LINE_W, 0.012);
  white.strip(s0, s1, -ROAD_HALF_WIDTH_M + 0.1 + LINE_W, -ROAD_HALF_WIDTH_M + 0.1, 0.012);
  for (let lane = 1; lane < LANE_COUNT; lane++) {
    const d = ROAD_HALF_WIDTH_M - lane * LANE_WIDTH_M;
    const first = Math.floor(s0 / DASH_PERIOD_M) * DASH_PERIOD_M;
    for (let s = first; s < s1; s += DASH_PERIOD_M) {
      const a = Math.max(s, s0);
      const b = Math.min(s + DASH_M, s1);
      if (b > a) white.strip(a, b, d + LINE_W / 2, d - LINE_W / 2, 0.012, 1.5);
    }
  }

  // Barreira central (perfil trapezoidal simplificado) e defensa metálica à direita.
  const barrier = B();
  barrier.wall(s0, s1, LEFT_BARRIER_D - 0.25, 0, 0.82);
  barrier.strip(s0, s1, LEFT_BARRIER_D + 0.1, LEFT_BARRIER_D - 0.25, 0.82);
  const guard = B();
  guard.wall(s0, s1, RIGHT_BARRIER_D + 0.05, 0.45, 0.78);

  return {
    origin: new THREE.Vector3(o.x, 0, o.z),
    asphalt: asphalt.build(),
    shoulders: shoulders.build(),
    terrain: terrain.build(),
    whiteLines: white.build(),
    yellowLines: yellow.build(),
    barrier: barrier.build(),
    guardrail: guard.build(),
  };
}

export function disposeChunk(c: ChunkGeometries): void {
  c.asphalt.dispose();
  c.shoulders.dispose();
  c.terrain.dispose();
  c.whiteLines.dispose();
  c.yellowLines.dispose();
  c.barrier.dispose();
  c.guardrail.dispose();
}
