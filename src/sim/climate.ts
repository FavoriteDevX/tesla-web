// Climatização: modelo térmico de um nó (cabine) com troca com o ambiente, ganho solar
// pelo teto de vidro, ocupantes e bomba de calor (COP dependente da temperatura externa).

import { VEHICLE_SPEC as SPEC } from '@/config/vehicleSpec';
import type { ClimateState, SeatId } from '@/types/vehicle';
import { clamp, interpolateTable } from './math';

export const CLIMATE_MIN_C = 15;
export const CLIMATE_MAX_C = 28;
const SEAT_HEATER_W_PER_LEVEL = 45;
const WHEEL_HEATER_W = 60;
const REAR_DEFROST_W = 280;

const HEAT_PUMP_COP: readonly (readonly [number, number])[] = [
  [-20, 1.2],
  [-10, 1.6],
  [0, 2.2],
  [10, 3.0],
  [20, 3.6],
];

export function heatPumpCop(outsideTempC: number): number {
  return interpolateTable(HEAT_PUMP_COP, outsideTempC);
}

export function fanPowerW(fanSpeed: number): number {
  return fanSpeed <= 0 ? 0 : 8 + 2.5 * fanSpeed * fanSpeed;
}

export interface ClimateStepInput {
  outsideTempC: number;
  sunElevationDeg: number;
  cloudCover: number;
  speedMps: number;
  occupied: boolean;
  parked: boolean;
  windowsVented: boolean;
  /** Veículo "acordado" (motorista presente ou fora de P). */
  awake: boolean;
}

export interface ClimateStepOutput {
  climate: ClimateState;
  /** Potência elétrica total da climatização (W). */
  electricalW: number;
}

export function stepClimate(prev: ClimateState, inp: ClimateStepInput, dt: number): ClimateStepOutput {
  const c: ClimateState = { ...prev };
  const keepOn = c.keepClimate !== 'off';
  const hvacActive = c.on && (inp.awake || keepOn);
  const target = c.sync ? c.driverTempC : (c.driverTempC + c.passengerTempC) / 2;

  // Proteção contra superaquecimento da cabine (carro estacionado e desocupado).
  const protection =
    !hvacActive && inp.parked && !inp.occupied && c.overheatProtection !== 'off' && (c.cabinTempC > 40 || (prev.overheatProtectionActive && c.cabinTempC > 37.5));
  c.overheatProtectionActive = protection;

  const uaW = SPEC.cabinUaWK + (inp.windowsVented ? 35 : 0) + Math.abs(inp.speedMps) * 0.8;
  const qAmbient = uaW * (inp.outsideTempC - c.cabinTempC);
  const sun = Math.max(0, Math.sin((inp.sunElevationDeg * Math.PI) / 180));
  const qSolar = 650 * sun * (1 - 0.7 * inp.cloudCover);
  const qOccupants = inp.occupied ? 110 : 0;

  let qHvac = 0;
  let fan = 0;
  let electrical = 0;

  if (hvacActive || protection) {
    const goal = protection ? 38 : target;
    const err = goal - c.cabinTempC;
    // LO/HI: extremos forçam capacidade máxima.
    const forceMax = !protection && (target <= CLIMATE_MIN_C ? -1 : target >= CLIMATE_MAX_C ? 1 : 0);
    fan = c.auto || protection ? clamp(Math.round(2 + Math.abs(err) * 1.3), 1, 10) : c.fanSpeed;
    if (c.defrostFront) fan = Math.max(fan, 7);
    const fanFactor = clamp(fan / 10, 0.15, 1);
    let qReq = err * 900 - (qAmbient + qSolar + qOccupants);
    if (forceMax !== 0) qReq = forceMax * 1e6;
    const coolingAllowed = (c.acOn || c.defrostFront) && !(protection && c.overheatProtection === 'noAc');
    if (qReq >= 0) {
      qHvac = Math.min(qReq, SPEC.maxHvacHeatKw * 1000 * fanFactor);
      electrical += qHvac / heatPumpCop(inp.outsideTempC);
    } else if (coolingAllowed) {
      qHvac = Math.max(qReq, -SPEC.maxHvacCoolKw * 1000 * fanFactor);
      electrical += -qHvac / 2.8;
    } else {
      // Só ventilação: no máximo leva a cabine à temperatura externa.
      const vent = Math.min(0, (inp.outsideTempC - c.cabinTempC) * 45 * fan);
      qHvac = Math.max(qReq, vent);
    }
    if (c.recirculate) qHvac *= 1.08;
    electrical += fanPowerW(fan);
    if (c.defrostFront) electrical += 300;
  }

  if (inp.awake || keepOn) {
    if (c.defrostRear) electrical += REAR_DEFROST_W;
    for (const level of Object.values(c.seatHeaters)) electrical += level * SEAT_HEATER_W_PER_LEVEL;
    if (c.steeringWheelHeater) electrical += WHEEL_HEATER_W;
  }

  c.cabinTempC += ((qAmbient + qSolar + qOccupants + qHvac) * dt) / SPEC.cabinThermalMassJK;
  c.hvacHeatFlowKw = qHvac / 1000;
  c.hvacPowerKw = electrical / 1000;
  if (c.auto && (hvacActive || protection)) c.fanSpeed = fan;
  return { climate: c, electricalW: electrical };
}

export function clampCabinSetpoint(value: number): number {
  return clamp(Math.round(value * 2) / 2, CLIMATE_MIN_C, CLIMATE_MAX_C);
}

export function createClimate(cabinTempC: number): ClimateState {
  const seatHeaters: Record<SeatId, number> = { driver: 0, passenger: 0, rearLeft: 0, rearCenter: 0, rearRight: 0 };
  return {
    on: true,
    auto: true,
    driverTempC: 21,
    passengerTempC: 21,
    sync: true,
    fanSpeed: 3,
    acOn: true,
    recirculate: false,
    defrostFront: false,
    defrostRear: false,
    seatHeaters,
    steeringWheelHeater: false,
    keepClimate: 'off',
    overheatProtection: 'on',
    cabinTempC,
    hvacPowerKw: 0,
    hvacHeatFlowKw: 0,
    overheatProtectionActive: false,
  };
}
