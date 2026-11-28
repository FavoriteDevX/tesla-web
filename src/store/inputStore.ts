// Entradas brutas do motorista. Teclado e controles virtuais escrevem aqui; o loop de
// simulação lê a cada passo. Não persistido e fora do carStore (escritas em alta frequência).

import { create } from 'zustand';

export interface InputSources {
  keyThrottle: boolean;
  keyBrake: boolean;
  keyLeft: boolean;
  keyRight: boolean;
  /** Pedais virtuais (touch) 0..1. */
  touchThrottle: number;
  touchBrake: number;
  /** Volante virtual normalizado (−1..1, + = esquerda) ou null quando solto. */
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

/** Freio aplicado agora (para regras de troca de marcha). */
export function isBrakeApplied(): boolean {
  const s = useInputStore.getState();
  return s.keyBrake || s.touchBrake > 0.08;
}
