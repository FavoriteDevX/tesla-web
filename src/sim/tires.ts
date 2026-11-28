// TPMS: temperatura do pneu (aquece com velocidade e frenagem) e pressão pela lei de
// Gay-Lussac sobre a pressão absoluta; vazamento lento simulável.

import { VEHICLE_SPEC as SPEC } from '@/config/vehicleSpec';
import { TIRE_IDS, type TireId, type TireState } from '@/types/vehicle';
import { lowPass } from './math';

const ATM_PSI = 14.696;
const REF_K = 293.15;

export function pressureAtTemperature(coldGaugePsi: number, tempC: number): number {
  return Math.max(0, (coldGaugePsi + ATM_PSI) * ((tempC + 273.15) / REF_K) - ATM_PSI);
}

export const TPMS_WARNING_PSI = SPEC.recommendedColdPsi * 0.75;
export const TPMS_CRITICAL_PSI = 20;

export interface TireStepInput {
  outsideTempC: number;
  speedMps: number;
  brake: number;
}

export function stepTires(prev: Record<TireId, TireState>, inp: TireStepInput, dt: number): Record<TireId, TireState> {
  const next = {} as Record<TireId, TireState>;
  const kph = Math.abs(inp.speedMps) * 3.6;
  for (const id of TIRE_IDS) {
    const t = prev[id];
    const front = id === 'frontLeft' || id === 'frontRight';
    const target = inp.outsideTempC + kph * 0.13 + inp.brake * (front ? 14 : 8);
    const tempC = lowPass(t.tempC, target, 360, dt);
    const coldPressurePsi = Math.max(0, t.coldPressurePsi - (t.leakRatePsiPerMin * dt) / 60);
    next[id] = {
      ...t,
      tempC,
      coldPressurePsi,
      pressurePsi: pressureAtTemperature(coldPressurePsi, tempC),
    };
  }
  return next;
}

export function createTires(outsideTempC: number): Record<TireId, TireState> {
  const tires = {} as Record<TireId, TireState>;
  for (const id of TIRE_IDS) {
    tires[id] = {
      coldPressurePsi: SPEC.recommendedColdPsi,
      tempC: outsideTempC,
      pressurePsi: pressureAtTemperature(SPEC.recommendedColdPsi, outsideTempC),
      leakRatePsiPerMin: 0,
    };
  }
  return tires;
}
