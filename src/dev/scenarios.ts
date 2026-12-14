// Cenários de demonstração via URL (?demo=...). Usam os mesmos comandos e a mesma física
// do carro real — o cenário "dirige" o simulador até o estado desejado antes do 1º quadro.
//   parked · doors · charging · drive · autosteer · lanechange · night · rain · trip
// Parâmetros de UI: ?app=<AppId> · ?tab=<SettingsTab> · ?nav=charger|city · ?controls=0|1 · ?theme=dark|light

import type { DriverInput, VehicleSimState } from '@/types/vehicle';
import * as cmd from '@/sim/commands';
import { stepSimulation } from '@/sim/simulation';
import { mpsToKph } from '@/sim/math';
import { useCarStore } from '@/store/carStore';
import { useEnergyStore } from '@/store/energyStore';
import { useUiStore, type AppId, type SettingsTab } from '@/store/uiStore';
import { poisInRange } from '@/sim/navigation';

const DT = 1 / 60;
const IDLE: DriverInput = { throttle: 0, brake: 0, steeringAbsolute: null, steeringRate: 0, lastSteerTouchS: 0 };

function run(state: VehicleSimState, input: DriverInput, seconds: number, until?: (s: VehicleSimState) => boolean): VehicleSimState {
  let s = state;
  // Alimenta o histórico do app Energia a cada 100 m, como a amostragem ao vivo.
  let segKm = s.drive.odometerKm;
  let segKwh = s.trip.currentDrive.energyKwh;
  let segT = s.simTimeS;
  for (let t = 0; t < seconds; t += DT) {
    s = stepSimulation(s, input, DT);
    const dist = s.drive.odometerKm - segKm;
    if (s.trip.currentDrive.energyKwh < segKwh - 1e-6) {
      segKm = s.drive.odometerKm;
      segKwh = s.trip.currentDrive.energyKwh;
      segT = s.simTimeS;
    } else if (dist >= 0.1) {
      const kwh = s.trip.currentDrive.energyKwh - segKwh;
      useEnergyStore.getState().push({ odometerKm: s.drive.odometerKm, whPerKm: (kwh * 1000) / dist, speedKph: (dist / Math.max(s.simTimeS - segT, 1e-3)) * 3600 });
      segKm = s.drive.odometerKm;
      segKwh = s.trip.currentDrive.energyKwh;
      segT = s.simTimeS;
    }
    if (until?.(s)) break;
  }
  return s;
}

/** Roda `seconds` tocando o volante a cada 9 s (satisfaz o monitoramento de mãos). */
function runHandsOn(state: VehicleSimState, seconds: number): VehicleSimState {
  let s = state;
  for (let t = 0; t < seconds; t += 9) {
    s = run(s, IDLE, Math.min(9, seconds - t));
    s = stepSimulation(s, { ...IDLE, steeringAbsolute: s.drive.steeringWheelDeg / 360 }, DT);
  }
  return s;
}

function cruise(s0: VehicleSimState, targetKph: number, autosteer: boolean): VehicleSimState {
  let s = cmd.shiftGear(s0, 'D', true);
  s = run(s, { ...IDLE, throttle: 0.85 }, 25, (x) => mpsToKph(x.drive.speedMps) >= targetKph);
  s = cmd.stalkDown(s, false);
  if (autosteer) s = cmd.stalkDown({ ...s, simTimeS: s.simTimeS + 0.1 }, false);
  s = { ...s, autopilot: { ...s.autopilot, setSpeedKph: targetKph } };
  s = runHandsOn(s, 6);
  return { ...s, notifications: [] };
}

export function applyDemoScenario(name: string | null): void {
  if (!name) return;
  const store = useCarStore.getState();
  let s: VehicleSimState = store;
  switch (name) {
    case 'doors':
      s = cmd.setClosure(s, 'frontLeft', true);
      s = cmd.setClosure(s, 'rearRight', true);
      s = cmd.setClosure(s, 'frunk', true);
      s = cmd.setClosure(s, 'trunk', true);
      s = run(s, IDLE, 4);
      break;
    case 'charging':
      s = cmd.setBatterySoc(s, 34);
      s = { ...s, battery: { ...s.battery, packTempC: 31 } };
      s = cmd.plugCharger(s, 'supercharger');
      s = run(s, IDLE, 12);
      break;
    case 'drive':
      s = cruise(s, 100, false);
      break;
    case 'autosteer':
      s = cruise(s, 110, true);
      break;
    case 'lanechange':
      s = cruise(s, 110, true);
      s = cmd.setTurnSignal(s, 'left');
      s = run(s, IDLE, 2.2);
      break;
    case 'night':
      s = cmd.setTimeOfDay(s, 21.5);
      s = run(s, IDLE, 0.5);
      s = cruise(s, 90, true);
      break;
    case 'trip':
      s = cruise(s, 115, true);
      s = runHandsOn(s, 150);
      break;
    case 'rain':
      s = cmd.setWeather(s, 'storm');
      s = { ...s, environment: { ...s.environment, rainIntensity: 0.85, cloudCover: 1 } };
      s = cruise(s, 80, true);
      break;
    default:
      return;
  }
  useCarStore.setState({ ...s, notifications: s.notifications });
}

const APP_IDS: AppId[] = ['camera', 'media', 'browser', 'arcade', 'energy', 'settings', 'climate', 'chargers'];
const TABS: SettingsTab[] = ['controls', 'pedals', 'charging', 'autopilot', 'display', 'safety', 'trips', 'software', 'service'];

export function applyUiParams(params: URLSearchParams): void {
  const ui = useUiStore.getState();
  const app = params.get('app') as AppId | null;
  const tab = params.get('tab') as SettingsTab | null;
  if (tab && TABS.includes(tab)) ui.setSettingsTab(tab);
  else if (app && APP_IDS.includes(app)) ui.openAppAt(app);
  const nav = params.get('nav');
  if (nav === 'charger' || nav === 'city') {
    const egoS = useCarStore.getState().world.egoS;
    const poi = poisInRange(egoS + 3000, egoS + 200_000, [nav])[0];
    if (poi) ui.setDestination(poi);
  } else if (params.has('nav')) {
    ui.setDestination(null);
  }
  if (params.get('controls') === '0') ui.set({ showVirtualControls: false });
  if (params.get('controls') === '1') ui.set({ showVirtualControls: true });
  const theme = params.get('theme');
  if (theme === 'dark' || theme === 'light') useCarStore.getState().updateSettings({ theme });
}
