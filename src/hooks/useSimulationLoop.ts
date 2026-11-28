// Loop de simulação: requestAnimationFrame com passo fixo de 120 Hz (acumulador),
// um único commit no Zustand por quadro e catch-up grosseiro quando a aba volta.

import { useEffect } from 'react';
import { VEHICLE_SPEC as SPEC } from '@/config/vehicleSpec';
import type { DriverInput } from '@/types/vehicle';
import { useCarStore } from '@/store/carStore';
import { useInputStore } from '@/store/inputStore';

export const PHYSICS_HZ = 120;
const STEP = 1 / PHYSICS_HZ;
const MAX_STEPS_PER_FRAME = 24;
const CATCH_UP_STEP = 1;
const MAX_CATCH_UP_S = 2 * 3600;

export function readDriverInput(simTimeS: number): DriverInput {
  const i = useInputStore.getState();
  const throttle = Math.max(i.keyThrottle ? 1 : 0, i.touchThrottle);
  const brake = Math.max(i.keyBrake ? 1 : 0, i.touchBrake);
  const steeringRate = (i.keyLeft ? 1 : 0) - (i.keyRight ? 1 : 0);
  const touching = i.touchSteer !== null || steeringRate !== 0;
  return {
    throttle,
    brake,
    steeringAbsolute: i.touchSteer,
    steeringRate,
    lastSteerTouchS: touching ? simTimeS : 0,
  };
}

export function useSimulationLoop(): void {
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let acc = 0;

    const frame = (now: number) => {
      const elapsed = (now - last) / 1000;
      last = now;
      const store = useCarStore.getState();
      const parked = store.drive.gear === 'P' && Math.abs(store.drive.speedMps) < 0.01;

      if (elapsed > 0.5 && parked) {
        // Aba voltou do segundo plano: estacionado, simula o tempo perdido em passos de 1 s
        // (carregamento, clima, TPMS continuam evoluindo).
        const lost = Math.min(elapsed, MAX_CATCH_UP_S);
        store.tick(readDriverInput(store.simTimeS), CATCH_UP_STEP, Math.floor(lost / CATCH_UP_STEP));
        acc = 0;
      } else {
        acc += Math.min(elapsed, 0.25);
        const steps = Math.min(Math.floor(acc / STEP), MAX_STEPS_PER_FRAME);
        if (steps > 0) {
          store.tick(readDriverInput(store.simTimeS), STEP, steps);
          acc -= steps * STEP;
        }
        if (acc > STEP * MAX_STEPS_PER_FRAME) acc = 0;
      }
      raf = requestAnimationFrame(frame);
    };

    // Catch-up de inicialização: carregamento enquanto o app estava fechado.
    const s = useCarStore.getState();
    const offline = (Date.now() - s.lastWallClockMs) / 1000;
    if (s.charging.cable !== null && offline > 2) {
      s.tick(readDriverInput(s.simTimeS), CATCH_UP_STEP, Math.floor(Math.min(offline, MAX_CATCH_UP_S)));
    }

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);
}

export const SIM_INFO = { physicsHz: PHYSICS_HZ, vehicle: SPEC.modelName };
