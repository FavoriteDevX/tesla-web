// Iluminação externa: farol automático (luz ambiente/chuva), farol alto automático,
// pisca com auto-cancelamento pelo retorno do volante, luzes de freio e de ré.

import type { Gear, LightsState } from '@/types/vehicle';

/** Período do pisca (~83 ciclos/min). */
export const BLINKER_PERIOD_S = 0.72;
/** Desaceleração por regeneração que acende a luz de freio. */
export const REGEN_BRAKE_LIGHT_DECEL = 1.3;

export interface LightsStepInput {
  gear: Gear;
  awake: boolean;
  isDark: boolean;
  wipersActive: boolean;
  speedMps: number;
  accelerationMps2: number;
  brakePedal: number;
  frictionBrakeForceN: number;
  holdActive: boolean;
  aebActive: boolean;
  steeringWheelDeg: number;
  /** Há veículo à frente dentro do alcance do farol alto. */
  vehicleAheadWithin200m: boolean;
  /** Troca de faixa do Autopilot em curso: não auto-cancelar pela direção. */
  autopilotLaneChange: boolean;
}

export function stepLights(prev: LightsState, inp: LightsStepInput, dt: number): LightsState {
  const l: LightsState = { ...prev };
  const driving = inp.gear !== 'P';

  // Pisca / alerta.
  if (l.turnSignal !== 'off' || l.hazards) {
    l.blinkerTimerS = (l.blinkerTimerS + dt) % BLINKER_PERIOD_S;
    l.blinkerOn = l.blinkerTimerS < BLINKER_PERIOD_S / 2;
  } else {
    l.blinkerTimerS = 0;
    l.blinkerOn = false;
  }

  // Auto-cancelamento: volante passou de 90° no sentido da seta e voltou abaixo de 15°.
  if (l.turnSignal !== 'off' && !inp.autopilotLaneChange) {
    const signed = l.turnSignal === 'left' ? inp.steeringWheelDeg : -inp.steeringWheelDeg;
    l.signalPeakSteerDeg = Math.max(l.signalPeakSteerDeg, signed);
    if (l.signalPeakSteerDeg > 90 && signed < 15) {
      l.turnSignal = 'off';
      l.signalPeakSteerDeg = 0;
    }
  } else if (l.turnSignal === 'off') {
    l.signalPeakSteerDeg = 0;
  }

  const lowBeam =
    inp.awake &&
    (l.headlightMode === 'on' || (l.headlightMode === 'auto' && (inp.isDark || (inp.wipersActive && driving))));
  l.lowBeamOn = lowBeam;
  l.highBeamOn = lowBeam && l.autoHighBeam && inp.isDark && Math.abs(inp.speedMps) > 11 && !inp.vehicleAheadWithin200m;
  l.drlOn = inp.awake && driving && l.headlightMode !== 'off';
  l.positionLightsOn = lowBeam || l.drlOn || (inp.awake && l.headlightMode === 'parking');
  l.brakeLightsOn =
    inp.brakePedal > 0.03 ||
    inp.frictionBrakeForceN > 80 ||
    inp.aebActive ||
    (inp.holdActive && driving) ||
    (Math.abs(inp.speedMps) > 0.5 && -inp.accelerationMps2 * Math.sign(inp.speedMps) > REGEN_BRAKE_LIGHT_DECEL);
  l.reverseLightsOn = inp.gear === 'R';
  return l;
}

export function createLights(): LightsState {
  return {
    headlightMode: 'auto',
    autoHighBeam: true,
    fogLights: false,
    turnSignal: 'off',
    hazards: false,
    interiorAmbient: true,
    lowBeamOn: false,
    highBeamOn: false,
    drlOn: false,
    positionLightsOn: false,
    brakeLightsOn: false,
    reverseLightsOn: false,
    blinkerOn: false,
    blinkerTimerS: 0,
    signalPeakSteerDeg: 0,
  };
}
