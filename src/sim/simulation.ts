// Passo de simulação completo: compõe todos os subsistemas em ordem física.
// Puro em relação ao estado (devolve um novo objeto); consome um RNG para o tráfego.

import { VEHICLE_SPEC as SPEC } from '@/config/vehicleSpec';
import { CLOSURE_IDS, DOOR_IDS, type ClosureId, type ClosureState, type DriverInput, type VehicleSimState } from '@/types/vehicle';
import { stepAutopilot } from './autopilot';
import { evaluateAlerts, pruneNotifications, pushNotification } from './alerts';
import { stepBattery } from './battery';
import { stepCharging } from './charging';
import { stepClimate } from './climate';
import { aeroDragForce, roadFriction, roadWheelAngleRad, rollingResistanceForce, stepFrenet, stepLongitudinal, stepSteering } from './dynamics';
import { stepEnvironment } from './environment';
import { stepLights } from './lights';
import { DEG, approach, mpsToKph } from './math';
import { computePowertrain, drivetrainElectricalPowerW, motorRpm } from './powertrain';
import { createRng, type Rng } from './random';
import { LEFT_BARRIER_D, RIGHT_BARRIER_D, RIGHT_SHOULDER_M, LEFT_SHOULDER_M, ROAD_HALF_WIDTH_M, laneFromD, road } from './road';
import { stepTires } from './tires';
import { initTraffic, stepTraffic } from './traffic';
import { stepWipers } from './wipers';

/** Velocidades dos atuadores dos fechamentos (fração/s). */
const CLOSURE_RATE: Record<ClosureId, number> = {
  frontLeft: 1.6,
  frontRight: 1.6,
  rearLeft: 1.6,
  rearRight: 1.6,
  frunk: 0.9,
  trunk: 0.55,
  chargePort: 2.5,
};

const STEERING_MODE_FACTOR = { comfort: 0.85, standard: 1, sport: 1.2 } as const;

let trafficRng: Rng = createRng(0x7aff1c);
export function reseedTraffic(seed: number): void {
  trafficRng = createRng(seed);
}

function stepClosures(closures: Record<ClosureId, ClosureState>, dt: number): Record<ClosureId, ClosureState> {
  let changed = false;
  const next = { ...closures };
  for (const id of CLOSURE_IDS) {
    const c = closures[id];
    const target = c.open ? 1 : 0;
    if (c.position !== target) {
      next[id] = { ...c, position: approach(c.position, target, CLOSURE_RATE[id], dt) };
      changed = true;
    }
  }
  return changed ? next : closures;
}

export function stepSimulation(prev: VehicleSimState, input: DriverInput, dt: number): VehicleSimState {
  let state: VehicleSimState = { ...prev, simTimeS: prev.simTimeS + dt };
  const settings = state.settings;
  const prevDrive = state.drive;
  const gear = prevDrive.gear;
  const awake = state.body.driverPresent || gear !== 'P';

  // 1) Ambiente.
  const environment = stepEnvironment(state.environment, dt);

  // 2) Pedais filtrados (atuadores com taxa limitada).
  const throttle = approach(prevDrive.throttle, input.throttle, input.throttle > prevDrive.throttle ? 4 : 7, dt);
  const brake = approach(prevDrive.brake, input.brake, input.brake > prevDrive.brake ? 9 : 12, dt);

  // 3) Tráfego inicial (sob demanda) e Autopilot/percepção sobre o mundo anterior.
  let world = state.world;
  if (world.traffic.length === 0 && environment.trafficDensity > 0 && world.nextTrafficId === 1) {
    const t = initTraffic(trafficRng, { s: world.egoS, d: world.egoD, speedMps: 0, lengthM: SPEC.lengthM, widthM: SPEC.widthM }, environment.trafficDensity, 1);
    world = { ...world, traffic: t.vehicles, nextTrafficId: t.nextId };
  }
  const doorsOpen = DOOR_IDS.some((id) => state.body.closures[id].position > 0.02);
  const ap = stepAutopilot(
    {
      ap: state.autopilot,
      gear,
      speedMps: prevDrive.speedMps,
      steeringWheelDeg: prevDrive.steeringWheelDeg,
      world,
      settings,
      turnSignal: state.lights.turnSignal,
      input,
      doorsOpen,
      seatbelt: state.body.driverSeatbelt,
    },
    dt,
  );

  // 4) Direção.
  const steeringWheelDeg = stepSteering(
    {
      currentWheelDeg: prevDrive.steeringWheelDeg,
      speedMps: prevDrive.speedMps,
      autosteerDeg: ap.steerCommandDeg,
      absolute: input.steeringAbsolute,
      rate: input.steeringRate,
      assistDeg: ap.assistDeg,
      steeringModeFactor: STEERING_MODE_FACTOR[settings.steeringMode],
    },
    dt,
  );
  const delta = roadWheelAngleRad(steeringWheelDeg);

  // 5) Trem de força.
  const mu = roadFriction(environment.rainIntensity, world.offRoad);
  const resistive = aeroDragForce(prevDrive.speedMps) + rollingResistanceForce(world.offRoad);
  const pt = computePowertrain({
    gear,
    speedMps: prevDrive.speedMps,
    throttle,
    brake,
    accelerationMode: settings.accelerationMode,
    stoppingMode: settings.stoppingMode,
    regenLevel: settings.regenLevel,
    regenLimitKw: state.battery.regenLimitKw,
    dischargeLimitKw: state.battery.dischargeLimitKw,
    accelCommandMps2: ap.accelCommandMps2,
    aebActive: ap.aebActive,
    forceHold: ap.forceHold,
    obstacleLimit: ap.obstacleLimit,
    frictionCoefficient: mu,
    resistiveForceN: resistive,
    wasHolding: prevDrive.holdActive,
  });

  // 6) Dinâmica longitudinal.
  const lon = stepLongitudinal(
    {
      speedMps: prevDrive.speedMps,
      gear,
      tractionForceN: pt.tractionForceN,
      regenForceN: pt.regenForceN,
      frictionBrakeForceN: pt.frictionBrakeForceN,
      offRoad: world.offRoad,
      gradeRad: 0,
    },
    dt,
  );
  let speedMps = lon.speedMps;

  // 7) Pose em Frenet, limites da via e colisões.
  const curvature = road.curvatureAt(world.egoS);
  const avgSpeed = (prevDrive.speedMps + speedMps) / 2;
  const lat = stepFrenet({ s: world.egoS, d: world.egoD, headingRel: world.egoHeadingRel }, avgSpeed, delta, curvature, mu, dt);
  let egoS = lat.s;
  let egoD = lat.d;
  let headingRel = lat.headingRel;
  let collision = world.collision;
  let collisionCooldown = Math.max(0, world.collisionCooldownS - dt);
  let collisionNotice = false;

  const halfW = SPEC.widthM / 2;
  const halfL = SPEC.lengthM / 2;
  const footprint = halfW * Math.abs(Math.cos(headingRel)) + halfL * Math.abs(Math.sin(headingRel));
  if (egoD + footprint > LEFT_BARRIER_D || egoD - footprint < RIGHT_BARRIER_D) {
    egoD = egoD > 0 ? LEFT_BARRIER_D - footprint : RIGHT_BARRIER_D + footprint;
    headingRel *= 0.3;
    if (Math.abs(speedMps) > 2.5) {
      collision = true;
      collisionNotice = collisionCooldown <= 0;
      collisionCooldown = 3;
    }
    speedMps *= 0.2;
  }

  let traffic = world.traffic;
  for (let i = 0; i < traffic.length; i++) {
    const v = traffic[i];
    const ds = v.s - egoS;
    const overlapS = halfL + v.lengthM / 2 - Math.abs(ds);
    const overlapD = footprint + v.widthM / 2 - Math.abs(v.d - egoD);
    if (overlapS > 0 && overlapD > 0) {
      const impact = Math.abs(speedMps - v.speedMps) > 1.5;
      // Separa os corpos pelo menor eixo de penetração.
      if (overlapS < overlapD * 1.5) egoS += ds > 0 ? -overlapS - 0.05 : overlapS + 0.05;
      else egoD += v.d > egoD ? -overlapD - 0.05 : overlapD + 0.05;
      if (impact) {
        collision = true;
        collisionNotice = collisionCooldown <= 0;
        collisionCooldown = 3;
        speedMps = 0;
        traffic = traffic.map((t, j) => (j === i ? { ...t, speedMps: 0 } : t));
      } else {
        speedMps = Math.min(Math.abs(speedMps), Math.abs(v.speedMps)) * Math.sign(speedMps);
      }
    }
  }

  const offRoad = egoD > ROAD_HALF_WIDTH_M + LEFT_SHOULDER_M + 0.2 || egoD < -(ROAD_HALF_WIDTH_M + RIGHT_SHOULDER_M + 0.2);
  const pose = road.toWorld(egoS, egoD);
  const distanceM = Math.abs(egoS - world.egoS);

  // 8) Tráfego.
  const tStep = stepTraffic(
    traffic,
    { s: egoS, d: egoD, speedMps, lengthM: SPEC.lengthM, widthM: SPEC.widthM },
    environment.trafficDensity,
    world.nextTrafficId,
    dt,
    trafficRng,
  );
  const zone = road.zoneAt(egoS);
  world = {
    ...world,
    egoS,
    egoD,
    egoHeadingRel: headingRel,
    egoX: pose.x,
    egoZ: pose.z,
    egoYaw: pose.heading + headingRel,
    egoLane: laneFromD(egoD),
    speedLimitKph: zone.limitKph,
    inConstructionZone: zone.construction,
    offRoad,
    collision,
    collisionCooldownS: collisionCooldown,
    traffic: tStep.vehicles,
    nextTrafficId: tStep.nextId,
    parkAssistFrontM: Math.abs(speedMps) < 3 && ap.perception.frontObstacleM !== null && ap.perception.frontObstacleM < 5 ? ap.perception.frontObstacleM : null,
    parkAssistRearM: Math.abs(speedMps) < 3 && ap.perception.rearObstacleM !== null && ap.perception.rearObstacleM < 5 ? ap.perception.rearObstacleM : null,
  };

  // 9) Iluminação, limpadores e clima (cargas auxiliares).
  let lights = stepLights(
    state.lights,
    {
      gear,
      awake,
      isDark: environment.isDark,
      wipersActive: state.wipers.activeLevel > 0,
      speedMps,
      accelerationMps2: lon.accelerationMps2,
      brakePedal: brake,
      frictionBrakeForceN: pt.frictionBrakeForceN,
      holdActive: pt.holdActive,
      aebActive: ap.aebActive,
      steeringWheelDeg,
      vehicleAheadWithin200m: ap.perception.vehicleAheadWithin200m,
      autopilotLaneChange: ap.autopilot.laneChange !== null,
    },
    dt,
  );
  if (ap.cancelTurnSignal) lights = { ...lights, turnSignal: 'off', signalPeakSteerDeg: 0 };
  if (collisionNotice) lights = { ...lights, hazards: true };

  const wipers = stepWipers(state.wipers, { gear, awake, rainIntensity: environment.rainIntensity, speedMps }, dt);
  const climateStep = stepClimate(
    state.climate,
    {
      outsideTempC: environment.outsideTempC,
      sunElevationDeg: environment.sunElevationDeg,
      cloudCover: environment.cloudCover,
      speedMps,
      occupied: state.body.driverPresent,
      parked: gear === 'P',
      windowsVented: state.body.windowsVented,
      awake,
    },
    dt,
  );

  const lightsW =
    (lights.lowBeamOn ? 38 : 0) + (lights.highBeamOn ? 55 : 0) + (lights.drlOn ? 14 : 0) + (lights.brakeLightsOn ? 8 : 0) + (lights.fogLights ? 30 : 0);
  const wiperW = wipers.sweeping ? 70 : 0;
  const sentryW = state.body.sentryMode && gear === 'P' && state.body.locked ? SPEC.sentryLoadW : 0;
  const baseW = awake ? SPEC.auxBaseLoadW : 25;
  const auxW = baseW + lightsW + wiperW + sentryW + climateStep.electricalW;

  // 10) Carregamento e bateria.
  const chargingStep = stepCharging(
    state.charging,
    {
      socPercent: state.battery.socPercent,
      packTempC: state.battery.packTempC,
      packVoltageV: state.battery.packVoltageV,
      portOpen: state.body.closures.chargePort.open,
      locked: state.body.locked,
      auxKw: auxW / 1000,
    },
    dt,
  );
  const drivetrainW = gear === 'P' ? 0 : drivetrainElectricalPowerW(pt.tractionForceN, pt.regenForceN, avgSpeed);
  const battery = stepBattery(
    state.battery,
    {
      drivetrainW,
      auxW,
      chargeInW: chargingStep.chargeInW,
      outsideTempC: environment.outsideTempC,
      speedMps,
      distanceM,
      isDcFastCharging: chargingStep.charging.cable === 'supercharger' && chargingStep.charging.status === 'charging',
      isDriving: gear !== 'P',
    },
    dt,
  );

  // 11) Carroceria: atuadores, trava ao arrancar, espelhos.
  let body = { ...state.body, closures: stepClosures(state.body.closures, dt) };
  if (chargingStep.closePort) body = { ...body, closures: { ...body.closures, chargePort: { ...body.closures.chargePort, open: false } } };
  const kph = mpsToKph(Math.abs(speedMps));
  let lockNotice = false;
  if (settings.driveAwayLock && !body.locked && kph > 8 && !doorsOpen) {
    body = { ...body, locked: true };
    lockNotice = true;
  }
  if (gear !== 'P' && body.mirrorsFolded) body = { ...body, mirrorsFolded: false };

  // 12) Odômetro, viagens.
  const distKm = distanceM / 1000;
  // Energia de viagem = tração (líquida de regen) + auxiliares, nunca a energia vinda do carregador.
  const energyKwh = ((drivetrainW + auxW) / 1000) * (dt / 3600);
  const addTrip = (t: { distanceKm: number; energyKwh: number }) => ({ distanceKm: t.distanceKm + distKm, energyKwh: t.energyKwh + (gear === 'P' ? 0 : energyKwh) });
  const trip = gear === 'P' && distKm === 0 ? state.trip : {
    tripA: addTrip(state.trip.tripA),
    tripB: addTrip(state.trip.tripB),
    sinceCharge: addTrip(state.trip.sinceCharge),
    currentDrive: { ...addTrip(state.trip.currentDrive), durationS: state.trip.currentDrive.durationS + (gear === 'P' ? 0 : dt) },
  };

  const wheelDelta = (avgSpeed * dt) / SPEC.wheelRadiusM;
  state = {
    ...state,
    environment,
    world,
    autopilot: ap.autopilot,
    drive: {
      ...prevDrive,
      throttle,
      brake,
      speedMps,
      accelerationMps2: lon.accelerationMps2,
      lateralAccelerationMps2: lat.lateralAccelerationMps2,
      yawRateRadS: lat.yawRateRadS,
      steeringWheelDeg,
      roadWheelDeg: delta / DEG,
      tractionForceN: pt.tractionForceN,
      regenForceN: pt.regenForceN,
      frictionBrakeForceN: pt.frictionBrakeForceN,
      motorPowerKw: (pt.tractionForceN * avgSpeed - pt.regenForceN * Math.abs(avgSpeed)) / 1000,
      motorRpm: motorRpm(speedMps),
      wheelRotationRad: (prevDrive.wheelRotationRad + wheelDelta) % (Math.PI * 2000),
      holdActive: pt.holdActive,
      creepActive: pt.creepActive,
      regenLimited: pt.regenLimited,
      obstacleAccelLimited: ap.obstacleLimit,
      tractionControlActive: pt.tractionControlActive,
      driverOverride: pt.driverOverride,
      odometerKm: prevDrive.odometerKm + distKm,
      driveTimeS: prevDrive.driveTimeS + (gear === 'P' ? 0 : dt),
    },
    lights,
    wipers,
    climate: climateStep.climate,
    charging: chargingStep.charging,
    battery,
    body,
    tires: stepTires(state.tires, { outsideTempC: environment.outsideTempC, speedMps, brake }, dt),
    trip,
  };

  for (const n of ap.notices) state = pushNotification(state, n);
  if (lockNotice) state = pushNotification(state, { code: 'LOCK_driveaway', severity: 'info', title: 'Portas travadas', message: 'Travamento automático ao arrancar.', durationS: 2.5 });
  if (collisionNotice) state = pushNotification(state, { code: 'COL_event', severity: 'critical', title: 'Colisão', message: 'Impacto detectado. Pisca-alerta acionado.', durationS: 6 });
  return { ...state, alerts: evaluateAlerts(state), notifications: pruneNotifications(state) };
}
