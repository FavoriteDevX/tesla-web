// Store central do veículo: estado completo da simulação + ações (regras em src/sim/commands)
// + tick do loop físico. Persistência parcial em localStorage.

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type {
  ChargerType,
  ClosureId,
  DriverInput,
  Gear,
  HeadlightMode,
  TireId,
  TurnSignal,
  VehicleSettings,
  VehicleSimState,
  WeatherPreset,
  WiperMode,
} from '@/types/vehicle';
import * as cmd from '@/sim/commands';
import { createInitialState } from '@/sim/initialState';
import { stepSimulation } from '@/sim/simulation';
import { pushNotification } from '@/sim/alerts';
import { isBrakeApplied } from './inputStore';

export interface CarActions {
  /** Avança a simulação `steps` passos de `dt` segundos com as mesmas entradas. */
  tick: (input: DriverInput, dt: number, steps?: number) => void;
  shiftGear: (gear: Gear) => void;
  stalkDown: () => void;
  stalkUp: () => void;
  adjustSetSpeed: (deltaKph: number) => void;
  setFollowDistance: (value: number) => void;
  setLocked: (locked: boolean) => void;
  toggleLock: () => void;
  toggleClosure: (id: ClosureId) => void;
  setClosure: (id: ClosureId, open: boolean) => void;
  plugCharger: (type: ChargerType) => void;
  unplugCharger: () => void;
  setChargingActive: (active: boolean) => void;
  setChargeLimit: (percent: number) => void;
  setChargeCurrent: (amps: number) => void;
  setTurnSignal: (signal: TurnSignal) => void;
  toggleHazards: () => void;
  setHeadlightMode: (mode: HeadlightMode) => void;
  cycleHeadlights: () => void;
  setWiperMode: (mode: WiperMode) => void;
  cycleWipers: () => void;
  washWindshield: () => void;
  setCabinTemp: (side: 'driver' | 'passenger', tempC: number) => void;
  updateClimate: (patch: Partial<VehicleSimState['climate']>) => void;
  updateSettings: (patch: Partial<VehicleSettings>) => void;
  updateBody: (patch: Partial<Pick<VehicleSimState['body'], 'sentryMode' | 'windowsVented' | 'childLock'>>) => void;
  setWeather: (weather: WeatherPreset) => void;
  setTimeOfDay: (hours: number) => void;
  setTimeScale: (scale: number) => void;
  setTrafficDensity: (density: number) => void;
  setOutsideTempOffset: (offset: number) => void;
  simulatePuncture: (tire: TireId) => void;
  inflateTires: () => void;
  setBatterySoc: (soc: number) => void;
  setDriverPresent: (present: boolean) => void;
  setSeatbelt: (buckled: boolean) => void;
  resetTrip: (which: 'tripA' | 'tripB') => void;
  clearCollision: () => void;
  dismissNotification: (id: number) => void;
  setPreconditioning: (on: boolean) => void;
  updateLights: (patch: Partial<Pick<VehicleSimState['lights'], 'autoHighBeam' | 'fogLights' | 'interiorAmbient'>>) => void;
  notify: (code: string, severity: 'info' | 'warning' | 'critical', title: string, message: string, durationS?: number) => void;
  resetVehicle: () => void;
}

export type CarStore = VehicleSimState & CarActions;

const PERSIST_VERSION = 1;

export const useCarStore = create<CarStore>()(
  persist(
    (set, get) => {
      const apply = (fn: (s: VehicleSimState) => VehicleSimState) => set((s) => fn(s));
      return {
        ...createInitialState(),
        tick: (input, dt, steps = 1) => {
          let s: VehicleSimState = get();
          for (let i = 0; i < steps; i++) s = stepSimulation(s, input, dt);
          set({ ...s, lastWallClockMs: Date.now() });
        },
        shiftGear: (gear) => apply((s) => cmd.shiftGear(s, gear, isBrakeApplied())),
        stalkDown: () => apply((s) => cmd.stalkDown(s, isBrakeApplied())),
        stalkUp: () => apply((s) => cmd.stalkUp(s, isBrakeApplied())),
        adjustSetSpeed: (d) => apply((s) => cmd.adjustSetSpeed(s, d)),
        setFollowDistance: (v) => apply((s) => cmd.setFollowDistance(s, v)),
        setLocked: (locked) => apply((s) => cmd.setLocked(s, locked)),
        toggleLock: () => apply((s) => cmd.setLocked(s, !s.body.locked)),
        toggleClosure: (id) => apply((s) => cmd.toggleClosure(s, id)),
        setClosure: (id, open) => apply((s) => cmd.setClosure(s, id, open)),
        plugCharger: (type) => apply((s) => cmd.plugCharger(s, type)),
        unplugCharger: () => apply((s) => cmd.unplugCharger(s)),
        setChargingActive: (a) => apply((s) => cmd.setChargingActive(s, a)),
        setChargeLimit: (p) => apply((s) => cmd.setChargeLimit(s, p)),
        setChargeCurrent: (a) => apply((s) => cmd.setChargeCurrent(s, a)),
        setTurnSignal: (sig) => apply((s) => cmd.setTurnSignal(s, sig)),
        toggleHazards: () => apply((s) => cmd.setHazards(s, !s.lights.hazards)),
        setHeadlightMode: (m) => apply((s) => cmd.setHeadlightMode(s, m)),
        cycleHeadlights: () => apply((s) => cmd.cycleHeadlights(s)),
        setWiperMode: (m) => apply((s) => cmd.setWiperMode(s, m)),
        cycleWipers: () => apply((s) => cmd.cycleWipers(s)),
        washWindshield: () => apply((s) => cmd.washWindshield(s)),
        setCabinTemp: (side, t) => apply((s) => cmd.setCabinTemp(s, side, t)),
        updateClimate: (patch) => apply((s) => cmd.updateClimate(s, patch)),
        updateSettings: (patch) => apply((s) => cmd.updateSettings(s, patch)),
        updateBody: (patch) => apply((s) => ({ ...s, body: { ...s.body, ...patch } })),
        setWeather: (w) => apply((s) => cmd.setWeather(s, w)),
        setTimeOfDay: (h) => apply((s) => cmd.setTimeOfDay(s, h)),
        setTimeScale: (x) => apply((s) => cmd.setTimeScale(s, x)),
        setTrafficDensity: (d) => apply((s) => cmd.setTrafficDensity(s, d)),
        setOutsideTempOffset: (o) => apply((s) => cmd.setOutsideTempOffset(s, o)),
        simulatePuncture: (t) => apply((s) => cmd.simulatePuncture(s, t)),
        inflateTires: () => apply((s) => cmd.inflateTires(s)),
        setBatterySoc: (soc) => apply((s) => cmd.setBatterySoc(s, soc)),
        setDriverPresent: (p) => apply((s) => cmd.setDriverPresent(s, p)),
        setSeatbelt: (b) => apply((s) => cmd.setSeatbelt(s, b)),
        resetTrip: (w) => apply((s) => cmd.resetTrip(s, w)),
        clearCollision: () => apply((s) => cmd.clearCollision(s)),
        dismissNotification: (id) => set((s) => ({ notifications: s.notifications.filter((n) => n.id !== id) })),
        resetVehicle: () => set({ ...createInitialState() }),
        setPreconditioning: (on) => apply((s) => cmd.setPreconditioning(s, on)),
        updateLights: (patch) => apply((s) => cmd.updateLights(s, patch)),
        notify: (code, severity, title, message, durationS) => apply((s) => pushNotification(s, { code, severity, title, message, durationS })),
      };
    },
    {
      name: 'ev-cockpit-vehicle',
      version: PERSIST_VERSION,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        settings: s.settings,
        battery: { socPercent: s.battery.socPercent, energyKwh: s.battery.energyKwh, packTempC: s.battery.packTempC, avgConsumptionWhKm: s.battery.avgConsumptionWhKm },
        charging: { limitPercent: s.charging.limitPercent, acCurrentLimitA: s.charging.acCurrentLimitA },
        drive: { odometerKm: s.drive.odometerKm },
        trip: s.trip,
        body: { locked: s.body.locked, sentryMode: s.body.sentryMode, childLock: s.body.childLock },
        climate: s.climate,
        lights: { headlightMode: s.lights.headlightMode, autoHighBeam: s.lights.autoHighBeam, fogLights: s.lights.fogLights, interiorAmbient: s.lights.interiorAmbient },
        wipers: { mode: s.wipers.mode },
        tires: s.tires,
        environment: { weather: s.environment.weather, timeScale: s.environment.timeScale, trafficDensity: s.environment.trafficDensity, outsideTempOffsetC: s.environment.outsideTempOffsetC },
        autopilot: { followDistance: s.autopilot.followDistance, setSpeedKph: s.autopilot.setSpeedKph },
        lastWallClockMs: s.lastWallClockMs,
      }),
      // Mescla profunda por fatia: o que não foi persistido vem do estado inicial (marcha P, v = 0).
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<Record<keyof VehicleSimState, object>>;
        const out = { ...current } as CarStore;
        for (const key of Object.keys(p) as (keyof VehicleSimState)[]) {
          const value = p[key];
          const base = current[key];
          (out as unknown as Record<string, unknown>)[key] =
            value && typeof value === 'object' && !Array.isArray(value) && base && typeof base === 'object' ? { ...base, ...value } : value;
        }
        return out;
      },
    },
  ),
);
