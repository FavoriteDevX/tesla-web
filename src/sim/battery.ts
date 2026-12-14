// Bateria: OCV × SoC por célula (química NCA/NMC típica), resistência interna, corrente,
// térmica do pack (I²R, troca com o ambiente, aquecimento/resfriamento ativos),
// limites de potência e estimativas de autonomia.

import { VEHICLE_SPEC as SPEC } from '@/config/vehicleSpec';
import type { BatteryState } from '@/types/vehicle';
import { clamp, interpolateTable, smoothstep } from './math';

const OCV_TABLE: readonly (readonly [number, number])[] = [
  [0, 3.0],
  [5, 3.3],
  [10, 3.45],
  [20, 3.56],
  [30, 3.62],
  [40, 3.68],
  [50, 3.74],
  [60, 3.82],
  [70, 3.9],
  [80, 3.98],
  [90, 4.08],
  [100, 4.19],
];

export function cellOpenCircuitVoltage(socPercent: number): number {
  return interpolateTable(OCV_TABLE, socPercent);
}

export function packOpenCircuitVoltage(socPercent: number): number {
  return cellOpenCircuitVoltage(socPercent) * SPEC.cellsInSeries;
}

/**
 * Corrente do pack para uma potência nos terminais P (W, + descarga):
 * P = (OCV − I·R)·I  →  I = (OCV − √(OCV² − 4RP)) / 2R.
 */
export function solvePackCurrent(powerW: number, ocv: number, resistance = SPEC.packResistanceOhm): number {
  const disc = ocv * ocv - 4 * resistance * powerW;
  if (disc <= 0) return ocv / (2 * resistance);
  return (ocv - Math.sqrt(disc)) / (2 * resistance);
}

/** Potência máxima de regeneração aceita (kW): cai com SoC alto e bateria fria. */
export function regenLimitKw(socPercent: number, packTempC: number): number {
  const socFactor = socPercent <= 90 ? 1 : clamp(1 - ((socPercent - 90) / 10) * 0.9, 0.05, 1);
  const tempFactor = clamp(0.15 + 0.85 * smoothstep(0, 22, packTempC), 0.15, 1);
  return SPEC.maxRegenPowerKw * socFactor * tempFactor;
}

/** Potência máxima de descarga (kW): cai com SoC muito baixo e frio intenso. */
export function dischargeLimitKw(socPercent: number, packTempC: number, energyKwh: number): number {
  if (energyKwh <= 0.05) return 0;
  const socFactor = socPercent >= 10 ? 1 : clamp(0.15 + (socPercent / 10) * 0.85, 0.15, 1);
  const tempFactor = clamp(0.55 + 0.45 * smoothstep(-15, 10, packTempC), 0.55, 1);
  return SPEC.maxPowerKw * 1.05 * socFactor * tempFactor;
}

export interface BatteryStepInput {
  /** Potência do trem de força (W, + descarga). */
  drivetrainW: number;
  /** Cargas auxiliares (W). */
  auxW: number;
  /** Potência entregue pelo carregador ao pack (W, ≥ 0). */
  chargeInW: number;
  outsideTempC: number;
  speedMps: number;
  /** Distância percorrida no passo (m, ≥ 0). */
  distanceM: number;
  isDcFastCharging: boolean;
  isDriving: boolean;
}

export function stepBattery(prev: BatteryState, inp: BatteryStepInput, dt: number): BatteryState {
  // Gestão térmica ativa.
  let thermalMode: BatteryState['thermalMode'] = 'idle';
  let thermalW = 0;
  const t = prev.packTempC;
  if (t > 38 || (inp.isDcFastCharging && t > 34)) {
    thermalMode = 'cooling';
    thermalW = clamp((t - 30) * 450, 600, 3500);
  } else if ((inp.isDriving && t < 8) || (inp.isDcFastCharging && t < 24) || (inp.chargeInW > 0 && t < 5) || (prev.preconditioning && t < 30)) {
    thermalMode = 'heating';
    thermalW = inp.isDcFastCharging ? 6000 : 3500;
  }

  const terminalW = inp.drivetrainW + inp.auxW + thermalW - inp.chargeInW;
  const ocv = packOpenCircuitVoltage(prev.socPercent);
  const current = solvePackCurrent(terminalW, ocv);
  const voltage = ocv - current * SPEC.packResistanceOhm;
  // Energia química: inclui perdas I²R.
  const chemicalW = ocv * current;
  const energyKwh = clamp(prev.energyKwh - (chemicalW * dt) / 3.6e6, 0, prev.usableCapacityKwh);
  const socPercent = (energyKwh / prev.usableCapacityKwh) * 100;

  // Térmica: geração I²R + aquecedor − resfriamento − troca com o ambiente (convecção ∝ velocidade).
  const joule = current * current * SPEC.packResistanceOhm;
  const ua = SPEC.packCoolingUaWK * (1 + Math.abs(inp.speedMps) / 25);
  const heatW =
    joule +
    (thermalMode === 'heating' ? thermalW * 0.95 : 0) -
    (thermalMode === 'cooling' ? thermalW * 2.6 : 0) -
    ua * (t - inp.outsideTempC);
  const packTempC = t + (heatW * dt) / SPEC.packThermalMassJK;

  // Consumo: instantâneo e média móvel ponderada por distância (janela ≈ 15 km).
  const driveWhKm = inp.speedMps > 0.5 || inp.speedMps < -0.5 ? (inp.drivetrainW + inp.auxW) / Math.abs(inp.speedMps) / 3.6 : 0;
  const alpha = clamp(inp.distanceM / 15000, 0, 1);
  const avg = inp.distanceM > 0 ? prev.avgConsumptionWhKm + (clamp(driveWhKm, -400, 1200) - prev.avgConsumptionWhKm) * alpha : prev.avgConsumptionWhKm;
  const avgClamped = clamp(avg, 80, 600);

  return {
    ...prev,
    energyKwh,
    socPercent,
    packVoltageV: voltage,
    packCurrentA: current,
    packPowerKw: terminalW / 1000,
    packTempC,
    thermalPowerKw: thermalW / 1000,
    thermalMode,
    regenLimitKw: regenLimitKw(socPercent, packTempC),
    dischargeLimitKw: dischargeLimitKw(socPercent, packTempC, energyKwh),
    ratedRangeKm: (energyKwh * 1000) / SPEC.ratedConsumptionWhKm,
    projectedRangeKm: (energyKwh * 1000) / avgClamped,
    avgConsumptionWhKm: avgClamped,
    instantConsumptionWhKm: driveWhKm,
    auxPowerKw: (inp.auxW + thermalW) / 1000,
  };
}

export function createBattery(socPercent: number, packTempC: number): BatteryState {
  const energyKwh = (SPEC.usableCapacityKwh * socPercent) / 100;
  const ocv = packOpenCircuitVoltage(socPercent);
  return {
    usableCapacityKwh: SPEC.usableCapacityKwh,
    energyKwh,
    socPercent,
    packVoltageV: ocv,
    packCurrentA: 0,
    packPowerKw: 0,
    packTempC,
    thermalPowerKw: 0,
    thermalMode: 'idle',
    preconditioning: false,
    regenLimitKw: regenLimitKw(socPercent, packTempC),
    dischargeLimitKw: dischargeLimitKw(socPercent, packTempC, energyKwh),
    ratedRangeKm: (energyKwh * 1000) / SPEC.ratedConsumptionWhKm,
    projectedRangeKm: (energyKwh * 1000) / 145,
    avgConsumptionWhKm: 145,
    instantConsumptionWhKm: 0,
    auxPowerKw: 0,
  };
}
