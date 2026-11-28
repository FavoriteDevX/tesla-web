// Utilitários numéricos compartilhados pelo motor de simulação.

export const KPH_PER_MPS = 3.6;
export const G = 9.80665;
export const DEG = Math.PI / 180;

export const mpsToKph = (v: number): number => v * KPH_PER_MPS;
export const kphToMps = (v: number): number => v / KPH_PER_MPS;

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function inverseLerp(a: number, b: number, value: number): number {
  return a === b ? 0 : clamp((value - a) / (b - a), 0, 1);
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = inverseLerp(edge0, edge1, x);
  return t * t * (3 - 2 * t);
}

/** Move `current` em direção a `target` com taxa máxima `rate` por segundo. */
export function approach(current: number, target: number, rate: number, dt: number): number {
  const step = rate * dt;
  if (current < target) return Math.min(current + step, target);
  return Math.max(current - step, target);
}

/** Filtro de primeira ordem com constante de tempo `tau` (s). */
export function lowPass(current: number, target: number, tau: number, dt: number): number {
  if (tau <= 0) return target;
  const alpha = 1 - Math.exp(-dt / tau);
  return current + (target - current) * alpha;
}

/** Interpolação linear em tabela ordenada [[x, y], ...], com saturação nas pontas. */
export function interpolateTable(table: readonly (readonly [number, number])[], x: number): number {
  if (x <= table[0][0]) return table[0][1];
  const last = table[table.length - 1];
  if (x >= last[0]) return last[1];
  for (let i = 1; i < table.length; i++) {
    const [x1, y1] = table[i];
    if (x <= x1) {
      const [x0, y0] = table[i - 1];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return last[1];
}

export function wrapAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

export function sign(value: number, epsilon = 1e-6): -1 | 0 | 1 {
  return value > epsilon ? 1 : value < -epsilon ? -1 : 0;
}

export function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}
