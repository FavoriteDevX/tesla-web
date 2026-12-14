// Histórico de consumo para o app Energia: uma amostra a cada 100 m (últimos 30 km).

import { create } from 'zustand';
import { useCarStore } from './carStore';

export interface EnergySample {
  odometerKm: number;
  whPerKm: number;
  speedKph: number;
}

interface EnergyStore {
  samples: EnergySample[];
  push: (s: EnergySample) => void;
  clear: () => void;
}

export const useEnergyStore = create<EnergyStore>((set) => ({
  samples: [],
  push: (s) => set((st) => ({ samples: [...st.samples, s].slice(-300) })),
  clear: () => set({ samples: [] }),
}));

const SEGMENT_KM = 0.1;

/** Inicia a amostragem (chamar uma vez na raiz). Retorna a função de cancelamento. */
export function startEnergySampling(): () => void {
  let last = useCarStore.getState();
  let segStartKm = last.drive.odometerKm;
  let segStartKwh = last.trip.currentDrive.energyKwh;
  let segStartTime = last.simTimeS;
  return useCarStore.subscribe((s) => {
    const dist = s.drive.odometerKm - segStartKm;
    // Nova viagem (contador zerado) → reinicia o segmento.
    if (s.trip.currentDrive.energyKwh < segStartKwh - 1e-6) {
      segStartKwh = s.trip.currentDrive.energyKwh;
      segStartKm = s.drive.odometerKm;
      segStartTime = s.simTimeS;
    } else if (dist >= SEGMENT_KM) {
      const kwh = s.trip.currentDrive.energyKwh - segStartKwh;
      const dt = Math.max(s.simTimeS - segStartTime, 1e-3);
      useEnergyStore.getState().push({ odometerKm: s.drive.odometerKm, whPerKm: (kwh * 1000) / dist, speedKph: (dist / dt) * 3600 });
      segStartKm = s.drive.odometerKm;
      segStartKwh = s.trip.currentDrive.energyKwh;
      segStartTime = s.simTimeS;
    }
    last = s;
  });
}
