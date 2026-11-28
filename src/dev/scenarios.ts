// Cenários de demonstração via URL (?demo=...). Usam os mesmos comandos e a mesma física
// do carro real — o cenário "dirige" o simulador até o estado desejado antes do 1º quadro.
//   parked · doors · charging · drive · autosteer · lanechange · night · rain

import type { DriverInput, VehicleSimState } from '@/types/vehicle';
import * as cmd from '@/sim/commands';
import { stepSimulation } from '@/sim/simulation';
import { mpsToKph } from '@/sim/math';
import { useCarStore } from '@/store/carStore';

const DT = 1 / 60;
const IDLE: DriverInput = { throttle: 0, brake: 0, steeringAbsolute: null, steeringRate: 0, lastSteerTouchS: 0 };

function run(state: VehicleSimState, input: DriverInput, seconds: number, until?: (s: VehicleSimState) => boolean): VehicleSimState {
  let s = state;
  for (let t = 0; t < seconds; t += DT) {
    s = stepSimulation(s, input, DT);
    if (until?.(s)) break;
  }
  return s;
}

function cruise(s0: VehicleSimState, targetKph: number, autosteer: boolean): VehicleSimState {
  let s = cmd.shiftGear(s0, 'D', true);
  s = run(s, { ...IDLE, throttle: 0.85 }, 25, (x) => mpsToKph(x.drive.speedMps) >= targetKph);
  s = cmd.stalkDown(s, false);
  if (autosteer) s = cmd.stalkDown({ ...s, simTimeS: s.simTimeS + 0.1 }, false);
  s = { ...s, autopilot: { ...s.autopilot, setSpeedKph: targetKph } };
  s = run(s, IDLE, 6);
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
