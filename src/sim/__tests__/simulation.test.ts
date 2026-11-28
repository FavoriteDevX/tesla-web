import { describe, expect, it } from 'vitest';
import type { DriverInput, VehicleSimState } from '@/types/vehicle';
import { createInitialState } from '../initialState';
import { stepSimulation } from '../simulation';
import { shiftGear, stalkDown, plugCharger, setClosure, setLocked } from '../commands';
import { mpsToKph } from '../math';
import { chargePowerKw } from '../charging';
import { pressureAtTemperature } from '../tires';
import { ackermannAngles } from '../dynamics';

const DT = 1 / 120;
const idle: DriverInput = { throttle: 0, brake: 0, steeringAbsolute: null, steeringRate: 0, lastSteerTouchS: 0 };

function run(state: VehicleSimState, input: DriverInput, seconds: number, until?: (s: VehicleSimState) => boolean): VehicleSimState {
  let s = state;
  for (let t = 0; t < seconds; t += DT) {
    s = stepSimulation(s, input, DT);
    if (until?.(s)) break;
  }
  return s;
}

function emptyRoad(): VehicleSimState {
  const s = createInitialState(new Date('2026-06-01T12:00:00'));
  return { ...s, environment: { ...s.environment, trafficDensity: 0 } };
}

describe('marchas', () => {
  it('exige freio para sair de P', () => {
    const s = shiftGear(emptyRoad(), 'D', false);
    expect(s.drive.gear).toBe('P');
    expect(s.notifications[0].code).toBe('GEAR_brake');
    expect(shiftGear(emptyRoad(), 'D', true).drive.gear).toBe('D');
  });

  it('bloqueia sair de P com cabo conectado', () => {
    const s = shiftGear(plugCharger(emptyRoad(), 'supercharger'), 'D', true);
    expect(s.drive.gear).toBe('P');
  });

  it('auto-park ao abrir a porta do motorista parado em D', () => {
    const s = setClosure(shiftGear(emptyRoad(), 'D', true), 'frontLeft', true);
    expect(s.drive.gear).toBe('P');
  });
});

describe('dinâmica longitudinal', () => {
  it('0–100 km/h entre 3,8 s e 5,5 s no modo padrão', () => {
    let s = shiftGear(emptyRoad(), 'D', true);
    let t = 0;
    while (mpsToKph(s.drive.speedMps) < 100 && t < 15) {
      s = stepSimulation(s, { ...idle, throttle: 1 }, DT);
      t += DT;
    }
    expect(t).toBeGreaterThan(3.8);
    expect(t).toBeLessThan(5.5);
  });

  it('one-pedal: soltar o acelerador desacelera e o Hold segura parado', () => {
    let s = shiftGear(emptyRoad(), 'D', true);
    s = run(s, { ...idle, throttle: 0.6 }, 6);
    const v0 = s.drive.speedMps;
    s = run(s, idle, 1.5);
    expect(s.drive.speedMps).toBeLessThan(v0 - 2);
    expect(s.lights.brakeLightsOn).toBe(true);
    s = run(s, idle, 25);
    expect(s.drive.speedMps).toBe(0);
    expect(s.drive.holdActive).toBe(true);
  });

  it('trava automaticamente ao passar de 8 km/h', () => {
    let s = shiftGear(emptyRoad(), 'D', true);
    s = run(s, { ...idle, throttle: 0.5 }, 3);
    expect(s.body.locked).toBe(true);
    expect(setClosure(s, 'trunk', true).body.closures.trunk.open).toBe(false);
  });
});

describe('energia', () => {
  it('consumo a 110 km/h constante fica entre 120 e 190 Wh/km', () => {
    let s = shiftGear(emptyRoad(), 'D', true);
    s = run(s, { ...idle, throttle: 1 }, 20, (x) => mpsToKph(x.drive.speedMps) >= 110);
    s = stalkDown(s, false);
    expect(s.autopilot.mode).toBe('tacc');
    // Segundo toque: Autosteer mantém o carro na via durante as curvas.
    s = stalkDown(s, false);
    expect(s.autopilot.mode).toBe('autosteer');
    s = { ...s, autopilot: { ...s.autopilot, setSpeedKph: 110 } };
    for (let i = 0; i < 4; i++) {
      s = run(s, idle, 14.9);
      s = stepSimulation(s, { ...idle, steeringAbsolute: s.drive.steeringWheelDeg / 360 }, DT);
    }
    expect(mpsToKph(s.drive.speedMps)).toBeGreaterThan(105);
    expect(s.battery.instantConsumptionWhKm).toBeGreaterThan(120);
    expect(s.battery.instantConsumptionWhKm).toBeLessThan(190);
  });

  it('curva DC entrega pico em SoC baixo e reduz perto de 80%', () => {
    expect(chargePowerKw('supercharger', 10, 32, 32)).toBeCloseTo(250, 0);
    expect(chargePowerKw('supercharger', 80, 32, 32)).toBeLessThan(60);
    expect(chargePowerKw('destination', 50, 25, 48)).toBeCloseTo(11.5, 1);
  });

  it('Supercharger aumenta o SoC', () => {
    let s = plugCharger({ ...emptyRoad(), battery: { ...emptyRoad().battery, packTempC: 30 } }, 'supercharger');
    const soc0 = s.battery.socPercent;
    s = run(s, idle, 120);
    expect(s.charging.status).toBe('charging');
    expect(s.charging.powerKw).toBeGreaterThan(40);
    expect(s.battery.socPercent).toBeGreaterThan(soc0 + 1.5);
  });
});

describe('subsistemas', () => {
  it('TPMS segue Gay-Lussac', () => {
    expect(pressureAtTemperature(42, 20)).toBeCloseTo(42, 3);
    expect(pressureAtTemperature(42, 50)).toBeGreaterThan(46);
  });

  it('Ackermann: roda interna esterça mais', () => {
    const a = ackermannAngles(0.3);
    expect(a.left).toBeGreaterThan(a.right);
  });

  it('não trava com porta aberta', () => {
    const s = setLocked(setClosure(emptyRoad(), 'rearRight', true), true);
    expect(s.body.locked).toBe(false);
  });

  it('Autosteer mantém o centro da faixa em curva', () => {
    let s = shiftGear(emptyRoad(), 'D', true);
    s = run(s, { ...idle, throttle: 0.8 }, 20, (x) => mpsToKph(x.drive.speedMps) >= 90);
    s = stalkDown(s, false);
    s = { ...s, simTimeS: s.simTimeS + 0.1 };
    s = stalkDown(s, false);
    expect(s.autopilot.mode).toBe('autosteer');
    // Toques periódicos no volante satisfazem o nag.
    for (let i = 0; i < 12; i++) {
      s = run(s, idle, 9.8);
      s = stepSimulation(s, { ...idle, steeringAbsolute: s.drive.steeringWheelDeg / 360 }, DT);
    }
    expect(s.autopilot.mode).toBe('autosteer');
    expect(Math.abs(s.world.egoD - 0)).toBeLessThan(0.5);
  });
});
