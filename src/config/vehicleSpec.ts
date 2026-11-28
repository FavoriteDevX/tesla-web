// Especificação física de referência de um sedã elétrico AWD de longa autonomia.
// Ordens de grandeza públicas (não são dados oficiais de fabricante).

export const VEHICLE_SPEC = {
  modelName: 'Sedã Long Range AWD',
  // Massa e geometria
  massKg: 1900,
  /** Fator de massa equivalente (inércia rotacional de rodas/motores). */
  rotationalMassFactor: 1.04,
  lengthM: 4.72,
  widthM: 1.85,
  heightM: 1.44,
  wheelbaseM: 2.875,
  trackM: 1.584,
  frontOverhangM: 0.84,
  rearOverhangM: 1.0,
  wheelRadiusM: 0.334,
  tireWidthM: 0.235,
  groundClearanceM: 0.14,
  // Aerodinâmica e rolamento
  dragCoefficient: 0.23,
  frontalAreaM2: 2.22,
  airDensityKgM3: 1.225,
  rollingResistance: 0.0085,
  offRoadRollingResistance: 0.06,
  // Trem de força
  gearRatio: 9.0,
  maxPowerKw: 324,
  maxTractionForceN: 15000,
  maxRegenPowerKw: 80,
  /** Força máxima de regeneração (≈ 0,2 g). */
  maxRegenForceN: 3800,
  maxFrictionDecelMps2: 9.8,
  maxSpeedKph: 233,
  maxReverseSpeedKph: 20,
  /** Eficiência média bateria → roda (motor + inversor). */
  drivetrainEfficiency: 0.91,
  /** Eficiência roda → bateria em regeneração. */
  regenEfficiency: 0.82,
  /** Posição do pedal que gera torque zero (one-pedal driving). */
  pedalCoastPoint: 0.14,
  creepSpeedKph: 6,
  creepForceN: 900,
  // Direção
  steeringRatio: 12,
  maxSteeringWheelDeg: 360,
  /** Velocidade de giro do volante via teclado (°/s) em baixa velocidade. */
  keyboardSteerRateDegS: 420,
  // Bateria
  usableCapacityKwh: 75,
  cellsInSeries: 96,
  packResistanceOhm: 0.075,
  packThermalMassJK: 3.6e5,
  packCoolingUaWK: 120,
  ratedConsumptionWhKm: 132,
  auxBaseLoadW: 260,
  sentryLoadW: 250,
  // Carregamento
  superchargerPeakKw: 250,
  destinationChargerKw: 11.5,
  mobileConnectorKw: 7.4,
  acChargeEfficiency: 0.9,
  dcChargeEfficiency: 0.96,
  onboardChargerMaxA: 48,
  // Pneus
  recommendedColdPsi: 42,
  // Cabine
  cabinThermalMassJK: 9.0e4,
  cabinUaWK: 55,
  maxHvacHeatKw: 7,
  maxHvacCoolKw: 6,
} as const;

export type VehicleSpec = typeof VEHICLE_SPEC;

export const PAINT_COLORS = {
  pearlWhite: { label: 'Branco Pérola', hex: '#eef0f2', metalness: 0.15, roughness: 0.28 },
  silver: { label: 'Prata Metálico', hex: '#9aa0a8', metalness: 0.75, roughness: 0.32 },
  deepBlue: { label: 'Azul Profundo', hex: '#1d3a78', metalness: 0.7, roughness: 0.3 },
  red: { label: 'Vermelho Multicamadas', hex: '#a3121d', metalness: 0.55, roughness: 0.26 },
  black: { label: 'Preto Sólido', hex: '#0d0e10', metalness: 0.35, roughness: 0.22 },
  graphite: { label: 'Cinza Grafite', hex: '#3b3f46', metalness: 0.6, roughness: 0.3 },
} as const;
