// Regras de comando (o que o motorista/UI pode pedir e quando o carro aceita).
// Cada comando é puro: recebe o estado e devolve o novo estado (com notificação se recusado).

import { VEHICLE_SPEC as SPEC } from '@/config/vehicleSpec';
import {
  DOOR_IDS,
  type ChargerType,
  type ClosureId,
  type Gear,
  type HeadlightMode,
  type TireId,
  type TurnSignal,
  type VehicleSettings,
  type VehicleSimState,
  type WeatherPreset,
  type WiperMode,
} from '@/types/vehicle';
import { disengageAutopilot, stalkDownInDrive, TACC_MAX_KPH, AUTOSTEER_MAX_KPH, type NoticeRequest } from './autopilot';
import { pushNotification } from './alerts';
import { clampCabinSetpoint } from './climate';
import { clamp, mpsToKph } from './math';

const notice = (code: string, title: string, message: string, severity: NoticeRequest['severity'] = 'warning'): NoticeRequest => ({
  code,
  title,
  message,
  severity,
});

function reject(state: VehicleSimState, req: NoticeRequest): VehicleSimState {
  return pushNotification(state, req);
}

export const anyDoorOpen = (s: VehicleSimState): boolean => DOOR_IDS.some((id) => s.body.closures[id].position > 0.02 || s.body.closures[id].open);

// ---------------------------------------------------------------- Marchas

export function shiftGear(state: VehicleSimState, target: Gear, brakeApplied: boolean): VehicleSimState {
  const { drive, charging } = state;
  if (target === drive.gear) return state;
  const kph = mpsToKph(drive.speedMps);

  if (target !== 'P' && charging.cable !== null) {
    return reject(state, notice('GEAR_cable', 'Cabo de carregamento conectado', 'Desconecte o cabo para sair de P.'));
  }
  if (target === 'P' && Math.abs(kph) > 3) {
    return reject(state, notice('GEAR_park_speed', 'Não é possível engatar P', 'Pare o veículo antes de engatar P.'));
  }
  if (drive.gear === 'P' && target !== 'P' && state.settings.requireBrakeToShift && !brakeApplied) {
    return reject(state, notice('GEAR_brake', 'Pressione o pedal do freio', 'Mantenha o freio pressionado para mudar de marcha.', 'info'));
  }
  if (target === 'R' && kph > 8) {
    return reject(state, notice('GEAR_rev_speed', 'Ré indisponível', 'Reduza a velocidade para engatar a ré.'));
  }
  if (target === 'D' && kph < -8) {
    return reject(state, notice('GEAR_fwd_speed', 'Drive indisponível', 'Reduza a velocidade para engatar D.'));
  }

  let next: VehicleSimState = { ...state, drive: { ...drive, gear: target } };
  if (state.autopilot.mode !== 'off') next = { ...next, autopilot: disengageAutopilot(state.autopilot, null).autopilot };

  if (drive.gear === 'P' && target !== 'P') {
    // Início de viagem: zera viagem atual, farol "desligado" volta ao automático,
    // porta de carga aberta (sem cabo) fecha sozinha.
    next = {
      ...next,
      trip: { ...next.trip, currentDrive: { distanceKm: 0, energyKwh: 0, durationS: 0 } },
      lights: next.lights.headlightMode === 'off' ? { ...next.lights, headlightMode: 'auto' } : next.lights,
      body: {
        ...next.body,
        driverPresent: true,
        closures: { ...next.body.closures, chargePort: { ...next.body.closures.chargePort, open: false } },
      },
      world: { ...next.world, collision: false },
      autopilot: { ...next.autopilot, autosteerLockedOut: false },
    };
  }
  if (target === 'P') {
    next = {
      ...next,
      body: {
        ...next.body,
        locked: next.settings.unlockOnPark ? false : next.body.locked,
        mirrorsFolded: next.settings.unlockOnPark ? false : next.body.mirrorsFolded,
      },
    };
  }
  return next;
}

/** Stalk para baixo: D (de P/R/N) ou, já em D, TACC (1×) / Autosteer (2×). */
export function stalkDown(state: VehicleSimState, brakeApplied: boolean): VehicleSimState {
  if (state.drive.gear !== 'D') return shiftGear(state, 'D', brakeApplied);
  const result = stalkDownInDrive(
    state.autopilot,
    {
      gear: state.drive.gear,
      speedMps: state.drive.speedMps,
      doorsOpen: anyDoorOpen(state),
      seatbelt: state.body.driverSeatbelt,
      collision: state.world.collision,
      brakeApplied,
      settings: state.settings,
      world: state.world,
    },
    state.simTimeS,
  );
  const next = { ...state, autopilot: result.autopilot };
  return result.notice ? pushNotification(next, result.notice) : next;
}

/** Stalk para cima: desengata o Autopilot ou engata R. */
export function stalkUp(state: VehicleSimState, brakeApplied: boolean): VehicleSimState {
  if (state.autopilot.mode !== 'off') {
    const r = disengageAutopilot(state.autopilot, null);
    return pushNotification({ ...state, autopilot: r.autopilot }, notice('AP_off', 'Autopilot desengatado', 'Controle devolvido ao motorista.', 'info'));
  }
  return shiftGear(state, 'R', brakeApplied);
}

export function adjustSetSpeed(state: VehicleSimState, deltaKph: number): VehicleSimState {
  const ap = state.autopilot;
  const max = ap.mode === 'autosteer' ? AUTOSTEER_MAX_KPH : TACC_MAX_KPH;
  return { ...state, autopilot: { ...ap, setSpeedKph: clamp(ap.setSpeedKph + deltaKph, 30, max) } };
}

export function setFollowDistance(state: VehicleSimState, value: number): VehicleSimState {
  return { ...state, autopilot: { ...state.autopilot, followDistance: clamp(Math.round(value), 1, 7) } };
}

// ---------------------------------------------------------------- Travas e fechamentos

export function setLocked(state: VehicleSimState, locked: boolean): VehicleSimState {
  if (locked && anyDoorOpen(state)) {
    return reject(state, notice('LOCK_door', 'Não foi possível travar', 'Há uma porta aberta.'));
  }
  return {
    ...state,
    body: { ...state.body, locked, mirrorsFolded: locked && state.settings.autoFoldMirrors && state.drive.gear === 'P' },
  };
}

const CLOSURE_LABEL: Record<ClosureId, string> = {
  frontLeft: 'Porta dianteira esquerda',
  frontRight: 'Porta dianteira direita',
  rearLeft: 'Porta traseira esquerda',
  rearRight: 'Porta traseira direita',
  frunk: 'Frunk',
  trunk: 'Porta-malas',
  chargePort: 'Porta de carregamento',
};

export function setClosure(state: VehicleSimState, id: ClosureId, open: boolean): VehicleSimState {
  const c = state.body.closures[id];
  if (c.open === open) return state;
  const kph = Math.abs(mpsToKph(state.drive.speedMps));
  const isDoor = (DOOR_IDS as readonly string[]).includes(id);

  if (open) {
    if (state.body.locked && id !== 'chargePort') {
      return reject(state, notice('CLOSURE_locked', 'Veículo travado', `Destrave para abrir: ${CLOSURE_LABEL[id]}.`, 'info'));
    }
    if (!isDoor && state.drive.gear !== 'P') {
      return reject(state, notice('CLOSURE_park', `${CLOSURE_LABEL[id]} indisponível`, 'Disponível apenas em P.'));
    }
    if (isDoor && kph > 5) {
      return reject(state, notice('CLOSURE_speed', 'Porta não pode abrir', 'Pare o veículo para abrir as portas.'));
    }
  } else if (id === 'chargePort' && state.charging.cable !== null) {
    return reject(state, notice('CHG_port_cable', 'Cabo conectado', 'Desconecte o cabo para fechar a porta de carregamento.'));
  }

  let next: VehicleSimState = {
    ...state,
    body: { ...state.body, closures: { ...state.body.closures, [id]: { ...c, open } } },
  };
  // Auto-Park: porta do motorista aberta com o carro parado em marcha.
  if (open && id === 'frontLeft' && state.drive.gear !== 'P' && kph < 1) {
    next = { ...next, drive: { ...next.drive, gear: 'P' } };
    next = pushNotification(next, notice('GEAR_autopark', 'Engatado em P', 'Porta do motorista aberta com o veículo parado.', 'info'));
  }
  if (!open && id === 'chargePort') next = { ...next, charging: { ...next.charging, portAutoCloseInS: null } };
  return next;
}

export function toggleClosure(state: VehicleSimState, id: ClosureId): VehicleSimState {
  return setClosure(state, id, !state.body.closures[id].open);
}

// ---------------------------------------------------------------- Carregamento

export function plugCharger(state: VehicleSimState, type: ChargerType): VehicleSimState {
  if (state.drive.gear !== 'P') return reject(state, notice('CHG_park', 'Engate P para carregar', 'O cabo só pode ser conectado em P.'));
  if (state.charging.cable !== null) return state;
  let next = state;
  if (!state.body.closures.chargePort.open) next = setClosure(next, 'chargePort', true);
  return {
    ...next,
    charging: {
      ...next.charging,
      cable: type,
      status: 'connecting',
      handshakeRemainingS: type === 'supercharger' ? 4 : 2.5,
      energyAddedKwh: 0,
      rangeAddedKm: 0,
      portAutoCloseInS: null,
    },
    trip: { ...next.trip, sinceCharge: { distanceKm: 0, energyKwh: 0 } },
  };
}

export function unplugCharger(state: VehicleSimState): VehicleSimState {
  if (state.charging.cable === null) return state;
  if (state.body.locked) {
    return reject(state, notice('CHG_latched', 'Cabo travado', 'Destrave o veículo para liberar o cabo.', 'info'));
  }
  return {
    ...state,
    charging: { ...state.charging, cable: null, status: 'disconnected', powerKw: 0, currentA: 0, portAutoCloseInS: 10 },
  };
}

export function setChargingActive(state: VehicleSimState, active: boolean): VehicleSimState {
  const c = state.charging;
  if (c.cable === null) return state;
  if (active && c.status === 'stopped') return { ...state, charging: { ...c, status: 'connecting', handshakeRemainingS: 1 } };
  if (!active && (c.status === 'charging' || c.status === 'connecting')) return { ...state, charging: { ...c, status: 'stopped' } };
  return state;
}

export function setChargeLimit(state: VehicleSimState, percent: number): VehicleSimState {
  return { ...state, charging: { ...state.charging, limitPercent: clamp(Math.round(percent), 50, 100) } };
}

export function setChargeCurrent(state: VehicleSimState, amps: number): VehicleSimState {
  return { ...state, charging: { ...state.charging, acCurrentLimitA: clamp(Math.round(amps), 5, SPEC.onboardChargerMaxA) } };
}

// ---------------------------------------------------------------- Luzes / limpadores

export function setTurnSignal(state: VehicleSimState, signal: TurnSignal): VehicleSimState {
  const next = state.lights.turnSignal === signal ? 'off' : signal;
  return { ...state, lights: { ...state.lights, turnSignal: next, signalPeakSteerDeg: 0 } };
}

export function setHazards(state: VehicleSimState, on: boolean): VehicleSimState {
  return { ...state, lights: { ...state.lights, hazards: on } };
}

export function setHeadlightMode(state: VehicleSimState, mode: HeadlightMode): VehicleSimState {
  return { ...state, lights: { ...state.lights, headlightMode: mode } };
}

export function cycleHeadlights(state: VehicleSimState): VehicleSimState {
  const order: HeadlightMode[] = ['auto', 'on', 'parking', 'off'];
  return setHeadlightMode(state, order[(order.indexOf(state.lights.headlightMode) + 1) % order.length]);
}

export function setWiperMode(state: VehicleSimState, mode: WiperMode): VehicleSimState {
  return { ...state, wipers: { ...state.wipers, mode } };
}

export function cycleWipers(state: VehicleSimState): VehicleSimState {
  const order: WiperMode[] = ['off', 'auto', '1', '2', '3', '4'];
  return setWiperMode(state, order[(order.indexOf(state.wipers.mode) + 1) % order.length]);
}

export function washWindshield(state: VehicleSimState): VehicleSimState {
  return { ...state, wipers: { ...state.wipers, washerRemainingS: 3.2 } };
}

// ---------------------------------------------------------------- Clima

export function setCabinTemp(state: VehicleSimState, side: 'driver' | 'passenger', tempC: number): VehicleSimState {
  const t = clampCabinSetpoint(tempC);
  const c = state.climate;
  if (side === 'driver') return { ...state, climate: { ...c, driverTempC: t, passengerTempC: c.sync ? t : c.passengerTempC } };
  return { ...state, climate: { ...c, passengerTempC: t, sync: false } };
}

export function updateClimate(state: VehicleSimState, patch: Partial<VehicleSimState['climate']>): VehicleSimState {
  return { ...state, climate: { ...state.climate, ...patch } };
}

// ---------------------------------------------------------------- Configurações / ambiente / serviço

export function updateSettings(state: VehicleSimState, patch: Partial<VehicleSettings>): VehicleSimState {
  return { ...state, settings: { ...state.settings, ...patch } };
}

export function setWeather(state: VehicleSimState, weather: WeatherPreset): VehicleSimState {
  return { ...state, environment: { ...state.environment, weather } };
}

export function setTimeOfDay(state: VehicleSimState, hours: number): VehicleSimState {
  return { ...state, environment: { ...state.environment, timeOfDayH: ((hours % 24) + 24) % 24 } };
}

export function setTimeScale(state: VehicleSimState, scale: number): VehicleSimState {
  return { ...state, environment: { ...state.environment, timeScale: clamp(scale, 0, 3600) } };
}

export function setTrafficDensity(state: VehicleSimState, density: number): VehicleSimState {
  return { ...state, environment: { ...state.environment, trafficDensity: clamp(density, 0, 1) } };
}

export function setOutsideTempOffset(state: VehicleSimState, offset: number): VehicleSimState {
  return { ...state, environment: { ...state.environment, outsideTempOffsetC: clamp(offset, -30, 25) } };
}

export function simulatePuncture(state: VehicleSimState, tire: TireId, psiPerMin = 6): VehicleSimState {
  return { ...state, tires: { ...state.tires, [tire]: { ...state.tires[tire], leakRatePsiPerMin: psiPerMin } } };
}

export function inflateTires(state: VehicleSimState): VehicleSimState {
  const tires = { ...state.tires };
  for (const id of Object.keys(tires) as TireId[]) tires[id] = { ...tires[id], coldPressurePsi: SPEC.recommendedColdPsi, leakRatePsiPerMin: 0 };
  return { ...state, tires };
}

export function setBatterySoc(state: VehicleSimState, socPercent: number): VehicleSimState {
  const soc = clamp(socPercent, 0, 100);
  return { ...state, battery: { ...state.battery, socPercent: soc, energyKwh: (state.battery.usableCapacityKwh * soc) / 100 } };
}

export function setDriverPresent(state: VehicleSimState, present: boolean): VehicleSimState {
  if (!present && state.drive.gear !== 'P') return reject(state, notice('DRV_leave', 'Engate P', 'Engate P antes de sair do veículo.'));
  return { ...state, body: { ...state.body, driverPresent: present } };
}

export function setSeatbelt(state: VehicleSimState, buckled: boolean): VehicleSimState {
  return { ...state, body: { ...state.body, driverSeatbelt: buckled } };
}

export function resetTrip(state: VehicleSimState, which: 'tripA' | 'tripB'): VehicleSimState {
  return { ...state, trip: { ...state.trip, [which]: { distanceKm: 0, energyKwh: 0 } } };
}

export function clearCollision(state: VehicleSimState): VehicleSimState {
  return { ...state, world: { ...state.world, collision: false, collisionCooldownS: 0 }, lights: { ...state.lights, hazards: false } };
}


export function setPreconditioning(state: VehicleSimState, on: boolean): VehicleSimState {
  if (state.battery.preconditioning === on) return state;
  return { ...state, battery: { ...state.battery, preconditioning: on } };
}

export function updateLights(state: VehicleSimState, patch: Partial<Pick<VehicleSimState['lights'], 'autoHighBeam' | 'fogLights' | 'interiorAmbient'>>): VehicleSimState {
  return { ...state, lights: { ...state.lights, ...patch } };
}
