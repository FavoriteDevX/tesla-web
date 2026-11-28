// Limpadores: sensor de chuva (modo automático), níveis 1–2 intermitentes e 3–4 contínuos,
// lavador com passadas extras. A posição do braço alimenta a animação 3D.

import type { Gear, WiperState } from '@/types/vehicle';
import { clamp } from './math';

/** Duração de meia passada (s) por nível. */
const SWEEP_S = [0, 0.6, 0.6, 0.55, 0.38];
/** Pausa entre ciclos (s) por nível. */
const PAUSE_S = [0, 5.5, 2.2, 0, 0];

export function autoWiperLevel(rainIntensity: number, speedMps: number): number {
  // Mais vento relativo → mais água no para-brisa.
  const effective = rainIntensity * (1 + Math.abs(speedMps) / 40);
  if (effective < 0.05) return 0;
  if (effective < 0.22) return 1;
  if (effective < 0.45) return 2;
  if (effective < 0.75) return 3;
  return 4;
}

export interface WiperStepInput {
  gear: Gear;
  awake: boolean;
  rainIntensity: number;
  speedMps: number;
}

export function stepWipers(prev: WiperState, inp: WiperStepInput, dt: number): WiperState {
  const w: WiperState = { ...prev };
  let level = 0;
  if (inp.awake) {
    if (w.mode === 'auto') level = inp.gear === 'P' ? 0 : autoWiperLevel(inp.rainIntensity, inp.speedMps);
    else if (w.mode !== 'off') level = Number(w.mode);
  }
  if (w.washerRemainingS > 0) {
    w.washerRemainingS = Math.max(0, w.washerRemainingS - dt);
    level = Math.max(level, 3);
  }
  w.activeLevel = level;

  if (w.sweeping) {
    const sweep = SWEEP_S[Math.max(level, 1)];
    w.armPosition = clamp(w.armPosition + (w.sweepDirection * dt) / sweep, 0, 1);
    if (w.armPosition >= 1) w.sweepDirection = -1;
    if (w.armPosition <= 0 && w.sweepDirection === -1) {
      w.sweeping = false;
      w.sweepDirection = 1;
      w.cycleTimerS = PAUSE_S[level] ?? 0;
    }
  } else if (level > 0) {
    w.cycleTimerS -= dt;
    if (w.cycleTimerS <= 0) {
      w.sweeping = true;
      w.sweepDirection = 1;
    }
  } else {
    w.cycleTimerS = 0;
  }
  return w;
}

export function createWipers(): WiperState {
  return { mode: 'auto', activeLevel: 0, armPosition: 0, cycleTimerS: 0, sweeping: false, sweepDirection: 1, washerRemainingS: 0 };
}
