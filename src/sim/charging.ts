// Carregamento: máquina de estados (conexão → handshake → carga → completo),
// curva DC dependente de SoC/temperatura, AC limitado por corrente, LED da porta.

import { VEHICLE_SPEC as SPEC } from '@/config/vehicleSpec';
import type { ChargePortLed, ChargerType, ChargingState } from '@/types/vehicle';
import { clamp, interpolateTable, smoothstep } from './math';

/** Curva típica de carregador DC de 250 kW para um pack de 75 kWh (kW × SoC%). */
const DC_CURVE: readonly (readonly [number, number])[] = [
  [0, 170],
  [5, 250],
  [20, 250],
  [30, 205],
  [40, 165],
  [50, 130],
  [60, 100],
  [70, 72],
  [80, 48],
  [90, 26],
  [95, 15],
  [100, 3],
];

const AC_TAPER: readonly (readonly [number, number])[] = [
  [0, 1],
  [93, 1],
  [100, 0.15],
];

export const AC_LINE_VOLTAGE_V = 240;

export function chargerNominalKw(type: ChargerType): number {
  switch (type) {
    case 'supercharger':
      return SPEC.superchargerPeakKw;
    case 'destination':
      return SPEC.destinationChargerKw;
    case 'mobile':
      return SPEC.mobileConnectorKw;
  }
}

export function chargerMaxCurrentA(type: ChargerType): number {
  return type === 'destination' ? SPEC.onboardChargerMaxA : type === 'mobile' ? 32 : 0;
}

/** Potência que o carregador consegue entregar agora (kW, lado da rede). */
export function chargePowerKw(type: ChargerType, socPercent: number, packTempC: number, acCurrentLimitA: number): number {
  if (type === 'supercharger') {
    // Bateria fria aceita bem menos potência: pré-condicionamento importa.
    const tempFactor = clamp(0.3 + 0.7 * smoothstep(10, 32, packTempC), 0.3, 1);
    return interpolateTable(DC_CURVE, socPercent) * tempFactor;
  }
  const byCurrent = (Math.min(acCurrentLimitA, chargerMaxCurrentA(type)) * AC_LINE_VOLTAGE_V) / 1000;
  return Math.min(chargerNominalKw(type), byCurrent) * interpolateTable(AC_TAPER, socPercent);
}

export function chargeEfficiency(type: ChargerType): number {
  return type === 'supercharger' ? SPEC.dcChargeEfficiency : SPEC.acChargeEfficiency;
}

/** Minutos para ir de `soc` até `limit` integrando a curva em passos de 1%. */
export function minutesToLimit(type: ChargerType, soc: number, limit: number, packTempC: number, acCurrentLimitA: number, auxKw: number): number {
  if (soc >= limit) return 0;
  const kwhPerPercent = SPEC.usableCapacityKwh / 100;
  let hours = 0;
  for (let s = soc; s < limit; s += 1) {
    const step = Math.min(1, limit - s);
    const net = chargePowerKw(type, s + step / 2, Math.max(packTempC, type === 'supercharger' ? 30 : packTempC), acCurrentLimitA) * chargeEfficiency(type) - auxKw;
    if (net <= 0.05) return Infinity;
    hours += (kwhPerPercent * step) / net;
  }
  return hours * 60;
}

export interface ChargingStepInput {
  socPercent: number;
  packTempC: number;
  packVoltageV: number;
  portOpen: boolean;
  locked: boolean;
  auxKw: number;
}

export interface ChargingStepOutput {
  charging: ChargingState;
  /** Potência entregue ao pack (W). */
  chargeInW: number;
  closePort: boolean;
}

export function stepCharging(prev: ChargingState, inp: ChargingStepInput, dt: number): ChargingStepOutput {
  const c: ChargingState = { ...prev };
  let chargeInW = 0;
  let closePort = false;

  if (c.cable === null) {
    c.status = 'disconnected';
    c.powerKw = 0;
    c.currentA = 0;
    c.voltageV = 0;
    c.cableLatched = false;
    c.handshakeRemainingS = 0;
    c.minutesToLimit = 0;
    if (c.portAutoCloseInS !== null) {
      c.portAutoCloseInS -= dt;
      if (c.portAutoCloseInS <= 0) {
        c.portAutoCloseInS = null;
        closePort = inp.portOpen;
      }
    }
    c.portLed = inp.portOpen ? 'white' : 'off';
    return { charging: c, chargeInW, closePort };
  }

  c.portAutoCloseInS = null;
  if (c.handshakeRemainingS > 0) {
    c.handshakeRemainingS = Math.max(0, c.handshakeRemainingS - dt);
    c.status = 'connecting';
    c.powerKw = 0;
  } else if (c.status === 'connecting') {
    c.status = inp.socPercent < c.limitPercent - 0.2 ? 'charging' : 'complete';
  }

  if (c.status === 'charging' && inp.socPercent >= c.limitPercent) c.status = 'complete';
  // Retoma automaticamente se o SoC cair 2% abaixo do limite (manutenção de carga).
  if (c.status === 'complete' && inp.socPercent < c.limitPercent - 2) c.status = 'charging';

  if (c.status === 'charging') {
    const gridKw = chargePowerKw(c.cable, inp.socPercent, inp.packTempC, c.acCurrentLimitA);
    c.powerKw = gridKw;
    chargeInW = gridKw * 1000 * chargeEfficiency(c.cable);
    if (c.cable === 'supercharger') {
      c.voltageV = inp.packVoltageV;
      c.currentA = (gridKw * 1000) / Math.max(inp.packVoltageV, 1);
    } else {
      c.voltageV = AC_LINE_VOLTAGE_V;
      c.currentA = (gridKw * 1000) / AC_LINE_VOLTAGE_V;
    }
    const netKwh = ((chargeInW / 1000 - inp.auxKw) * dt) / 3600;
    c.energyAddedKwh += Math.max(0, netKwh);
    c.rangeAddedKm = (c.energyAddedKwh * 1000) / SPEC.ratedConsumptionWhKm;
    c.minutesToLimit = minutesToLimit(c.cable, inp.socPercent, c.limitPercent, inp.packTempC, c.acCurrentLimitA, inp.auxKw);
  } else {
    c.powerKw = 0;
    c.currentA = 0;
    c.voltageV = c.cable === 'supercharger' ? inp.packVoltageV : AC_LINE_VOLTAGE_V;
    c.minutesToLimit = 0;
  }

  // O cabo fica travado durante a carga ou com o carro trancado.
  c.cableLatched = c.status === 'charging' || c.status === 'connecting' || inp.locked;
  c.portLed = portLedFor(c.status);
  return { charging: c, chargeInW, closePort };
}

export function portLedFor(status: ChargingState['status']): ChargePortLed {
  switch (status) {
    case 'connecting':
    case 'stopped':
      return 'blue';
    case 'charging':
      return 'greenPulse';
    case 'complete':
      return 'green';
    case 'disconnected':
      return 'off';
  }
}

export function createCharging(): ChargingState {
  return {
    cable: null,
    status: 'disconnected',
    limitPercent: 80,
    acCurrentLimitA: 32,
    powerKw: 0,
    voltageV: 0,
    currentA: 0,
    energyAddedKwh: 0,
    rangeAddedKm: 0,
    minutesToLimit: 0,
    cableLatched: false,
    portLed: 'off',
    portAutoCloseInS: null,
    handshakeRemainingS: 0,
  };
}
