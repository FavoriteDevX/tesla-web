// Estado inicial completo do veículo (carro estacionado na rodovia, em P, destravado).

import { CLOSURE_IDS, type ClosureId, type ClosureState, type VehicleSettings, type VehicleSimState } from '@/types/vehicle';
import { createAutopilot } from './autopilot';
import { createBattery } from './battery';
import { createCharging } from './charging';
import { createClimate } from './climate';
import { createEnvironment } from './environment';
import { createLights } from './lights';
import { laneCenterD, road } from './road';
import { createTires } from './tires';
import { createWipers } from './wipers';

export const START_S = 400;
export const START_LANE = 1;

export function createSettings(): VehicleSettings {
  return {
    accelerationMode: 'standard',
    stoppingMode: 'hold',
    steeringMode: 'standard',
    regenLevel: 'standard',
    autosteerEnabled: true,
    autoLaneChange: true,
    fcwSensitivity: 'medium',
    aebEnabled: true,
    laneAssist: 'assist',
    speedLimitWarning: 'display',
    speedOffsetKph: 0,
    setSpeedFromLimit: false,
    driveAwayLock: true,
    unlockOnPark: true,
    autoFoldMirrors: true,
    requireBrakeToShift: true,
    theme: 'dark',
    paintColor: 'pearlWhite',
    interiorColor: 'black',
    units: 'metric',
  };
}

export function createClosures(): Record<ClosureId, ClosureState> {
  const closures = {} as Record<ClosureId, ClosureState>;
  for (const id of CLOSURE_IDS) closures[id] = { open: false, position: 0 };
  return closures;
}

export function createInitialState(now = new Date()): VehicleSimState {
  const environment = createEnvironment(now);
  const egoD = laneCenterD(START_LANE);
  const pose = road.toWorld(START_S, egoD);
  return {
    simTimeS: 0,
    drive: {
      gear: 'P',
      speedMps: 0,
      accelerationMps2: 0,
      lateralAccelerationMps2: 0,
      yawRateRadS: 0,
      throttle: 0,
      brake: 0,
      steeringWheelDeg: 0,
      roadWheelDeg: 0,
      tractionForceN: 0,
      regenForceN: 0,
      frictionBrakeForceN: 0,
      motorPowerKw: 0,
      motorRpm: 0,
      wheelRotationRad: 0,
      holdActive: false,
      creepActive: false,
      regenLimited: false,
      obstacleAccelLimited: false,
      tractionControlActive: false,
      driverOverride: false,
      odometerKm: 12480,
      driveTimeS: 0,
    },
    battery: createBattery(78, environment.outsideTempC + 2),
    charging: createCharging(),
    body: {
      locked: false,
      closures: createClosures(),
      mirrorsFolded: false,
      windowsVented: false,
      driverPresent: true,
      driverSeatbelt: true,
      sentryMode: false,
      childLock: false,
    },
    lights: createLights(),
    wipers: createWipers(),
    climate: createClimate(environment.outsideTempC + 3),
    tires: createTires(environment.outsideTempC),
    environment,
    world: {
      egoS: START_S,
      egoD,
      egoHeadingRel: 0,
      egoX: pose.x,
      egoZ: pose.z,
      egoYaw: pose.heading,
      egoLane: START_LANE,
      speedLimitKph: road.speedLimitAt(START_S),
      inConstructionZone: false,
      offRoad: false,
      collision: false,
      collisionCooldownS: 0,
      traffic: [],
      nextTrafficId: 1,
      parkAssistFrontM: null,
      parkAssistRearM: null,
    },
    autopilot: createAutopilot(),
    settings: createSettings(),
    trip: {
      tripA: { distanceKm: 0, energyKwh: 0 },
      tripB: { distanceKm: 0, energyKwh: 0 },
      sinceCharge: { distanceKm: 0, energyKwh: 0 },
      currentDrive: { distanceKm: 0, energyKwh: 0, durationS: 0 },
    },
    alerts: [],
    notifications: [],
    nextNotificationId: 1,
    lastWallClockMs: now.getTime(),
  };
}
