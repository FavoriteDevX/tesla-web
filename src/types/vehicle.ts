// Tipos do domínio do veículo. Todas as grandezas internas em SI (ver CLAUDE.md).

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
  /** Velocidade longitudinal assinada (m/s). Negativa em ré. */
  speedMps: number;
  /** Aceleração longitudinal no referencial do carro (m/s²). */
  accelerationMps2: number;
  lateralAccelerationMps2: number;
  yawRateRadS: number;
  /** Pedais efetivos após filtragem (0..1). */
  throttle: number;
  brake: number;
  /** Ângulo do volante (graus, positivo = esquerda). */
  steeringWheelDeg: number;
  /** Ângulo médio das rodas dianteiras (modelo bicicleta, graus, positivo = esquerda). */
  roadWheelDeg: number;
  tractionForceN: number;
  regenForceN: number;
  frictionBrakeForceN: number;
  /** Potência mecânica do motor nas rodas (kW, negativa em regen). */
  motorPowerKw: number;
  motorRpm: number;
  /** Ângulo de rotação acumulado das rodas (rad) — usado pela renderização. */
  wheelRotationRad: number;
  holdActive: boolean;
  creepActive: boolean;
  regenLimited: boolean;
  /** Aceleração limitada por obstáculo próximo. */
  obstacleAccelLimited: boolean;
  /** Controle de tração limitando torque (pista molhada / aderência). */
  tractionControlActive: boolean;
  /** Motorista acelerando acima do comando do TACC. */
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
  /** Positiva = descarga. */
  packPowerKw: number;
  packTempC: number;
  /** Aquecimento/resfriamento ativo do pack (kW elétricos). */
  thermalPowerKw: number;
  thermalMode: 'idle' | 'heating' | 'cooling';
  /** Pré-condicionamento para carga rápida solicitado pela navegação. */
  preconditioning: boolean;
  regenLimitKw: number;
  dischargeLimitKw: number;
  ratedRangeKm: number;
  projectedRangeKm: number;
  /** Consumo médio móvel (Wh/km), ponderado pela distância. */
  avgConsumptionWhKm: number;
  /** Consumo instantâneo (Wh/km); 0 quando parado. */
  instantConsumptionWhKm: number;
  auxPowerKw: number;
}

export interface ChargingState {
  cable: ChargerType | null;
  status: ChargeStatus;
  limitPercent: number;
  /** Limite de corrente AC configurado (A). */
  acCurrentLimitA: number;
  powerKw: number;
  voltageV: number;
  currentA: number;
  energyAddedKwh: number;
  rangeAddedKm: number;
  minutesToLimit: number;
  cableLatched: boolean;
  portLed: ChargePortLed;
  /** Tempo restante (s) para a porta de carga fechar sozinha após desconectar. */
  portAutoCloseInS: number | null;
  /** Tempo de handshake restante (s). */
  handshakeRemainingS: number;
}

export interface ClosureState {
  /** Comando: deseja aberto. */
  open: boolean;
  /** Posição real 0 (fechado) .. 1 (aberto), animada pelos atuadores simulados. */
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
  /** Estados resultantes (atuadores). */
  lowBeamOn: boolean;
  highBeamOn: boolean;
  drlOn: boolean;
  positionLightsOn: boolean;
  brakeLightsOn: boolean;
  reverseLightsOn: boolean;
  /** Fase do pisca (true = lâmpada acesa). */
  blinkerOn: boolean;
  blinkerTimerS: number;
  /** Rastreio de auto-cancelamento da seta. */
  signalPeakSteerDeg: number;
}

export interface WiperState {
  mode: WiperMode;
  /** Velocidade efetiva 0 (parado) .. 4. */
  activeLevel: number;
  /** Fase do braço 0..1 (0 = repouso, 1 = topo do curso). */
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
  /** Fluxo térmico entregue à cabine (kW, + aquecendo, − resfriando). */
  hvacHeatFlowKw: number;
  overheatProtectionActive: boolean;
}

export interface TireState {
  /** Pressão manométrica atual (psi). */
  pressurePsi: number;
  /** Pressão a frio de referência (20 °C) (psi). */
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
  /** Densidade de tráfego 0..1 (0 = via vazia). */
  trafficDensity: number;
  /** 0 (noite) .. 1 (pleno sol). */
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
  /** Fator sobre o limite de velocidade (personalidade do motorista). */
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
  /** Distância livre medida pelos sensores (m) à frente/atrás (park assist). */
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
  /** Tempo contínuo de esterço do motorista com Autosteer ativo (override). */
  steerOverrideTimerS: number;
  nagLevel: 0 | 1 | 2;
  strikes: number;
  autosteerLockedOut: boolean;
  stalkPressTimesS: number[];
  stoppedHoldS: number;
  resumeRequired: boolean;
  speedLimitExceeded: boolean;
  /** Ângulo de volante comandado pelo Autosteer (graus). */
  commandedSteerDeg: number;
  /** Trajetória planejada (d alvo) para renderização. */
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

/** Entradas brutas do motorista (teclado + controles virtuais), por passo. */
export interface DriverInput {
  throttle: number;
  brake: number;
  /** Volante absoluto normalizado (−1..1, positivo = esquerda) quando o dedo está no volante. */
  steeringAbsolute: number | null;
  /** Taxa de esterço por teclado (−1, 0, 1; positivo = esquerda). */
  steeringRate: number;
  /** Momento (s de simulação) do último toque/força no volante. */
  lastSteerTouchS: number;
}
