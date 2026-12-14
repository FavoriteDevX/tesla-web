// Exterior lighting: automatic headlights (ambient light/rain), automatic high beams,
// turn signals self-cancelling as the wheel returns, brake and reverse lights.

import type { Gear, LightsState } from '@/types/vehicle';

/** Blinker period (~83 cycles/min). */
export const BLINKER_PERIOD_S = 0.72;
/** Regenerative deceleration that turns on the brake lights. */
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
  /** There is a vehicle ahead within high-beam range. */
  vehicleAheadWithin200m: boolean;
  /** Autopilot lane change in progress: do not self-cancel from steering. */
  autopilotLaneChange: boolean;
}

export function stepLights(prev: LightsState, inp: LightsStepInput, dt: number): LightsState {
  const l: LightsState = { ...prev };
  const driving = inp.gear !== 'P';

  // Turn signal / hazards.
  if (l.turnSignal !== 'off' || l.hazards) {
    l.blinkerTimerS = (l.blinkerTimerS + dt) % BLINKER_PERIOD_S;
    l.blinkerOn = l.blinkerTimerS < BLINKER_PERIOD_S / 2;
  } else {
    l.blinkerTimerS = 0;
    l.blinkerOn = false;
  }

  // Self-cancel: the wheel went past 90° in the signal direction and came back below 15°.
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
