// Vehicle domain types. All internal quantities are SI (see CLAUDE.md).

export type Gear = 'P' | 'R' | 'N' | 'D';

export type DoorId = 'frontLeft' | 'frontRight' | 'rearLeft' | 'rearRight';
export type ClosureId = DoorId | 'frunk' | 'trunk' | 'chargePort';
export type TireId = 'frontLeft' | 'frontRight' | 'rearLeft' | 'rearRight';
export type SeatId = 'driver' | 'passenger' | 'rearLeft' | 'rearCenter' | 'rearRight';

export const DOOR_IDS: readonly DoorId[] = ['frontLeft', 'frontRight', 'rearLeft', 'rearRight'];
export const CLOSURE_IDS: readonly ClosureId[] = [...DOOR_IDS, 'frunk', 'trunk', 'chargePort'];
export const TIRE_IDS: readonly TireId[] = ['frontLeft', 'frontRight', 'rearLeft', 'rearRight'];
export const SEAT_IDS: readonly SeatId[] = ['driver', 'passenger', 'rearLeft', 'rearCenter', 'rearRight'];

export type AccelerationMode = 'chill' | 'standard' | 'sport';
export type StoppingMode = 'creep' | 'roll' | 'hold';
export type SteeringMode = 'comfort' | 'standard' | 'sport';
export type RegenLevel = 'standard' | 'low';
export type HeadlightMode = 'off' | 'parking' | 'on' | 'auto';
export type WiperMode = 'off' | 'auto' | '1' | '2' | '3' | '4';
export type TurnSignal = 'off' | 'left' | 'right';
export type AutopilotMode = 'off' | 'tacc' | 'autosteer';
export type ChargerType = 'supercharger' | 'destination' | 'mobile';
export type ChargeStatus = 'disconnected' | 'connecting' | 'charging' | 'complete' | 'stopped';
export type ChargePortLed = 'off' | 'white' | 'blue' | 'greenPulse' | 'green' | 'amber';
export type KeepClimateMode = 'off' | 'on' | 'dog' | 'camp';
export type OverheatProtection = 'off' | 'noAc' | 'on';
export type FcwSensitivity = 'off' | 'late' | 'medium' | 'early';
export type LaneAssistMode = 'off' | 'warning' | 'assist';
export type SpeedLimitWarning = 'off' | 'display' | 'chime';
export type WeatherPreset = 'clear' | 'cloudy' | 'rain' | 'storm';
export type ThemePreference = 'auto' | 'dark' | 'light';
export type AlertSeverity = 'info' | 'warning' | 'critical';
export type PaintColor = 'pearlWhite' | 'silver' | 'deepBlue' | 'red' | 'black' | 'graphite';
export type InteriorColor = 'black' | 'white';
export type TrafficVehicleType = 'sedan' | 'suv' | 'hatch' | 'pickup' | 'truck' | 'bus' | 'motorcycle';

export interface DriveState {
  gear: Gear;
  /** Signed longitudinal speed (m/s). Negative in reverse. */
  speedMps: number;
  /** Longitudinal acceleration in the vehicle frame (m/s²). */
  accelerationMps2: number;
  lateralAccelerationMps2: number;
  yawRateRadS: number;
  /** Effective pedal positions after filtering (0..1). */
  throttle: number;
  brake: number;
  /** Steering wheel angle (degrees, positive = left). */
  steeringWheelDeg: number;
  /** Mean front road-wheel angle (bicycle model, degrees, positive = left). */
  roadWheelDeg: number;
  tractionForceN: number;
  regenForceN: number;
  frictionBrakeForceN: number;
  /** Mechanical motor power at the wheels (kW, negative while regenerating). */
  motorPowerKw: number;
  motorRpm: number;
  /** Accumulated wheel rotation angle (rad) — used for rendering. */
  wheelRotationRad: number;
  holdActive: boolean;
  creepActive: boolean;
  regenLimited: boolean;
  /** Acceleration limited by a nearby obstacle. */
  obstacleAccelLimited: boolean;
  /** Traction control limiting torque (wet road / low grip). */
  tractionControlActive: boolean;
  /** Driver pressing the accelerator above the TACC command. */
  driverOverride: boolean;
  odometerKm: number;
  driveTimeS: number;
}

export interface BatteryState {
  usableCapacityKwh: number;
  energyKwh: number;
  socPercent: number;
  packVoltageV: number;
  packCurrentA: number;
  /** Positive = discharge. */
  packPowerKw: number;
  packTempC: number;
  /** Active pack heating/cooling (electrical kW). */
  thermalPowerKw: number;
  thermalMode: 'idle' | 'heating' | 'cooling';
  /** Fast-charge preconditioning requested by navigation. */
  preconditioning: boolean;
  regenLimitKw: number;
  dischargeLimitKw: number;
  ratedRangeKm: number;
  projectedRangeKm: number;
  /** Distance-weighted moving average consumption (Wh/km). */
  avgConsumptionWhKm: number;
  /** Instantaneous consumption (Wh/km); 0 when stopped. */
  instantConsumptionWhKm: number;
  auxPowerKw: number;
}

export interface ChargingState {
  cable: ChargerType | null;
  status: ChargeStatus;
  limitPercent: number;
  /** Configured AC current limit (A). */
  acCurrentLimitA: number;
  powerKw: number;
  voltageV: number;
  currentA: number;
  energyAddedKwh: number;
  rangeAddedKm: number;
  minutesToLimit: number;
  cableLatched: boolean;
  portLed: ChargePortLed;
  /** Time left (s) before the charge port closes by itself after unplugging. */
  portAutoCloseInS: number | null;
  /** Remaining handshake time (s). */
  handshakeRemainingS: number;
}

export interface ClosureState {
  /** Command: wants open. */
  open: boolean;
  /** Actual position 0 (closed) .. 1 (open), animated by the simulated actuators. */
  position: number;
}

export interface BodyState {
  locked: boolean;
  closures: Record<ClosureId, ClosureState>;
  mirrorsFolded: boolean;
  windowsVented: boolean;
  driverPresent: boolean;
  driverSeatbelt: boolean;
  sentryMode: boolean;
  childLock: boolean;
}

export interface LightsState {
  headlightMode: HeadlightMode;
  autoHighBeam: boolean;
  fogLights: boolean;
  turnSignal: TurnSignal;
  hazards: boolean;
  interiorAmbient: boolean;
  /** Resulting states (actuators). */
  lowBeamOn: boolean;
  highBeamOn: boolean;
  drlOn: boolean;
  positionLightsOn: boolean;
  brakeLightsOn: boolean;
  reverseLightsOn: boolean;
  /** Blinker phase (true = lamp lit). */
  blinkerOn: boolean;
  blinkerTimerS: number;
  /** Turn-signal self-cancel tracking. */
  signalPeakSteerDeg: number;
}

export interface WiperState {
  mode: WiperMode;
  /** Effective speed 0 (stopped) .. 4. */
  activeLevel: number;
  /** Arm phase 0..1 (0 = parked, 1 = top of the stroke). */
  armPosition: number;
  cycleTimerS: number;
  sweeping: boolean;
  sweepDirection: 1 | -1;
  washerRemainingS: number;
}

export interface ClimateState {
  on: boolean;
  auto: boolean;
  driverTempC: number;
  passengerTempC: number;
  sync: boolean;
  fanSpeed: number;
  acOn: boolean;
  recirculate: boolean;
  defrostFront: boolean;
  defrostRear: boolean;
  seatHeaters: Record<SeatId, number>;
  steeringWheelHeater: boolean;
  keepClimate: KeepClimateMode;
  overheatProtection: OverheatProtection;
  cabinTempC: number;
  hvacPowerKw: number;
  /** Heat flow delivered to the cabin (kW, + heating, − cooling). */
  hvacHeatFlowKw: number;
  overheatProtectionActive: boolean;
}

export interface TireState {
  /** Current gauge pressure (psi). */
  pressurePsi: number;
  /** Cold reference pressure at 20 °C (psi). */
  coldPressurePsi: number;
  tempC: number;
  leakRatePsiPerMin: number;
}

export interface EnvironmentState {
  timeOfDayH: number;
  dayOfYear: number;
  latitudeDeg: number;
  timeScale: number;
  weather: WeatherPreset;
  rainIntensity: number;
  cloudCover: number;
  outsideTempC: number;
  outsideTempOffsetC: number;
  sunElevationDeg: number;
  /** Traffic density 0..1 (0 = empty road). */
  trafficDensity: number;
  /** 0 (night) .. 1 (full sun). */
  ambientLight: number;
  isDark: boolean;
}

export interface TrafficVehicle {
  id: number;
  type: TrafficVehicleType;
  color: string;
  lengthM: number;
  widthM: number;
  s: number;
  d: number;
  lane: number;
  targetLane: number;
  laneChangeProgress: number;
  speedMps: number;
  /** Factor over the speed limit (driver personality). */
  speedFactor: number;
  desiredSpeedMps: number;
  accelMps2: number;
  brakeLights: boolean;
  blinker: TurnSignal;
  laneChangeCooldownS: number;
  stoppedTimerS: number;
}

export interface WorldState {
  egoS: number;
  egoD: number;
  egoHeadingRel: number;
  egoX: number;
  egoZ: number;
  egoYaw: number;
  egoLane: number;
  speedLimitKph: number;
  inConstructionZone: boolean;
  offRoad: boolean;
  collision: boolean;
  collisionCooldownS: number;
  traffic: TrafficVehicle[];
  nextTrafficId: number;
  /** Free distance measured by the sensors (m) ahead/behind (park assist). */
  parkAssistFrontM: number | null;
  parkAssistRearM: number | null;
}

export interface LaneChangeState {
  direction: 'left' | 'right';
  fromLane: number;
  targetLane: number;
  progress: number;
  waitingS: number;
  started: boolean;
}

export interface AutopilotState {
  mode: AutopilotMode;
  setSpeedKph: number;
  followDistance: number;
  targetLane: number;
  laneChange: LaneChangeState | null;
  leadVehicleId: number | null;
  leadGapM: number | null;
  leadRelSpeedMps: number | null;
  timeToCollisionS: number | null;
  fcwActive: boolean;
  aebActive: boolean;
  aebHoldS: number;
  blindSpotLeft: boolean;
  blindSpotRight: boolean;
  laneDeparture: 'none' | 'left' | 'right';
  handsOnTimerS: number;
  /** Continuous driver steering time while Autosteer is active (override). */
  steerOverrideTimerS: number;
  nagLevel: 0 | 1 | 2;
  strikes: number;
  autosteerLockedOut: boolean;
  stalkPressTimesS: number[];
  stoppedHoldS: number;
  resumeRequired: boolean;
  speedLimitExceeded: boolean;
  /** Steering wheel angle commanded by Autosteer (degrees). */
  commandedSteerDeg: number;
  /** Planned trajectory (target d) for rendering. */
  plannedTargetD: number;
}

export interface VehicleSettings {
  accelerationMode: AccelerationMode;
  stoppingMode: StoppingMode;
  steeringMode: SteeringMode;
  regenLevel: RegenLevel;
  autosteerEnabled: boolean;
  autoLaneChange: boolean;
  fcwSensitivity: FcwSensitivity;
  aebEnabled: boolean;
  laneAssist: LaneAssistMode;
  speedLimitWarning: SpeedLimitWarning;
  speedOffsetKph: number;
  setSpeedFromLimit: boolean;
  driveAwayLock: boolean;
  unlockOnPark: boolean;
  autoFoldMirrors: boolean;
  requireBrakeToShift: boolean;
  theme: ThemePreference;
  paintColor: PaintColor;
  interiorColor: InteriorColor;
  units: 'metric' | 'imperial';
}

export interface TripCounter {
  distanceKm: number;
  energyKwh: number;
}

export interface TripState {
  tripA: TripCounter;
  tripB: TripCounter;
  sinceCharge: TripCounter;
  currentDrive: TripCounter & { durationS: number };
}

export interface VehicleAlert {
  code: string;
  severity: AlertSeverity;
  title: string;
  message: string;
  raisedAtS: number;
}

export interface VehicleNotification {
  id: number;
  code: string;
  severity: AlertSeverity;
  title: string;
  message: string;
  createdAtS: number;
  expiresAtS: number;
}

export interface VehicleSimState {
  simTimeS: number;
  drive: DriveState;
  battery: BatteryState;
  charging: ChargingState;
  body: BodyState;
  lights: LightsState;
  wipers: WiperState;
  climate: ClimateState;
  tires: Record<TireId, TireState>;
  environment: EnvironmentState;
  world: WorldState;
  autopilot: AutopilotState;
  settings: VehicleSettings;
  trip: TripState;
  alerts: VehicleAlert[];
  notifications: VehicleNotification[];
  nextNotificationId: number;
  lastWallClockMs: number;
}

/** Raw driver inputs (keyboard + virtual controls), per step. */
export interface DriverInput {
  throttle: number;
  brake: number;
  /** Normalized absolute steering wheel (−1..1, positive = left) while a finger is on the wheel. */
  steeringAbsolute: number | null;
  /** Keyboard steering rate (−1, 0, 1; positive = left). */
  steeringRate: number;
  /** Time (simulation s) of the last steering touch/torque. */
  lastSteerTouchS: number;
}
