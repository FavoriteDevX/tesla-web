// Raw driver inputs. Keyboard and virtual controls write here; the simulation loop
// reads them every step. Not persisted and kept out of carStore (high-frequency writes).

import { create } from 'zustand';

export interface InputSources {
  keyThrottle: boolean;
  keyBrake: boolean;
  keyLeft: boolean;
  keyRight: boolean;
  /** Virtual pedals (touch) 0..1. */
  touchThrottle: number;
  touchBrake: number;
  /** Normalized virtual steering wheel (−1..1, + = left) or null when released. */
  touchSteer: number | null;
}

interface InputStore extends InputSources {
  set: (patch: Partial<InputSources>) => void;
  reset: () => void;
}

const initial: InputSources = {
  keyThrottle: false,
  keyBrake: false,
  keyLeft: false,
  keyRight: false,
  touchThrottle: 0,
  touchBrake: 0,
  touchSteer: null,
};

export const useInputStore = create<InputStore>((set) => ({
  ...initial,
  set: (patch) => set(patch),
  reset: () => set(initial),
}));

/** Brake currently applied (for gear-shift rules). */
export function isBrakeApplied(): boolean {
  const s = useInputStore.getState();
  return s.keyBrake || s.touchBrake > 0.08;
}
