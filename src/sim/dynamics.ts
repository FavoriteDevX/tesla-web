// Longitudinal (forces) and lateral (kinematic bicycle model with an understeer
// gradient) dynamics integrated in Frenet coordinates over the road.

import { VEHICLE_SPEC as SPEC } from '@/config/vehicleSpec';
import type { Gear } from '@/types/vehicle';
import { DEG, G, approach, clamp, kphToMps } from './math';

const MASS_EFF = SPEC.massKg * SPEC.rotationalMassFactor;
/** Understeer gradient (s²/m²): reduces yaw at high speed. */
const UNDERSTEER_GRADIENT = 0.0016;

export function aeroDragForce(speedMps: number): number {
  return 0.5 * SPEC.airDensityKgM3 * SPEC.dragCoefficient * SPEC.frontalAreaM2 * speedMps * speedMps;
}

export function rollingResistanceForce(offRoad: boolean): number {
  return (offRoad ? SPEC.offRoadRollingResistance : SPEC.rollingResistance) * SPEC.massKg * G;
}

export interface LongitudinalInput {
  speedMps: number;
  gear: Gear;
  tractionForceN: number;
  regenForceN: number;
  frictionBrakeForceN: number;
  offRoad: boolean;
  /** Road grade (rad, + uphill). */
  gradeRad: number;
}

export interface LongitudinalOutput {
  speedMps: number;
  accelerationMps2: number;
}

/**
 * Integrates speed with static-friction handling: resistive forces never
 * reverse the direction of motion; at rest the car only starts if traction beats resistance.
 */
export function stepLongitudinal(inp: LongitudinalInput, dt: number): LongitudinalOutput {
  const v = inp.speedMps;
  if (inp.gear === 'P') {
    // Parking pawl: brings the car to a stop quickly.
    const next = approach(v, 0, 12, dt);
    return { speedMps: next, accelerationMps2: (next - v) / dt };
  }
  const gravity = -SPEC.massKg * G * Math.sin(inp.gradeRad);
  const opposing = inp.regenForceN + inp.frictionBrakeForceN + aeroDragForce(v) + rollingResistanceForce(inp.offRoad);
  const drive = inp.tractionForceN + gravity;

  let next: number;
  if (Math.abs(v) < 0.02) {
    if (Math.abs(drive) > opposing) {
      next = v + ((drive - Math.sign(drive) * opposing) / MASS_EFF) * dt;
    } else {
      next = 0;
    }
  } else {
    const a = (drive - Math.sign(v) * opposing) / MASS_EFF;
    next = v + a * dt;
    // Resistances cannot reverse direction: clamp to zero when crossing zero without traction that way.
    if (Math.sign(next) !== Math.sign(v) && Math.sign(drive) !== Math.sign(next)) next = 0;
  }
  return { speedMps: next, accelerationMps2: (next - v) / dt };
}

export interface SteeringInput {
  currentWheelDeg: number;
  speedMps: number;
  /** Autosteer command (steering wheel degrees) or null. */
  autosteerDeg: number | null;
  /** Normalized absolute steering wheel (touch) or null. */
  absolute: number | null;
  /** Keyboard rate −1..1. */
  rate: number;
  /** Lane assist correction (steering wheel degrees). */
  assistDeg: number;
  steeringModeFactor: number;
}

/** Updates the steering wheel angle from the command sources (priority: driver > Autosteer). */
export function stepSteering(inp: SteeringInput, dt: number): number {
  const max = SPEC.maxSteeringWheelDeg;
  const kph = Math.abs(inp.speedMps) * 3.6;
  let wheel = inp.currentWheelDeg;
  if (inp.absolute !== null) {
    wheel = approach(wheel, clamp(inp.absolute, -1, 1) * max, 1400, dt);
  } else if (inp.rate !== 0) {
    // Keyboard: slower rotation at high speed to keep the car controllable.
    const rate = (SPEC.keyboardSteerRateDegS * inp.steeringModeFactor) / (1 + kph / 35);
    wheel += inp.rate * rate * dt;
  } else if (inp.autosteerDeg !== null) {
    wheel = approach(wheel, inp.autosteerDeg, 380, dt);
  } else if (Math.abs(inp.speedMps) > 0.3) {
    // Self-centering (caster): stronger with speed.
    wheel = approach(wheel, 0, 70 + kph * 4, dt);
  }
  wheel += inp.assistDeg * dt * 4;
  return clamp(wheel, -max, max);
}

/** Road-wheel steering angle (bicycle model) from the steering wheel, in rad. */
export function roadWheelAngleRad(steeringWheelDeg: number): number {
  return (steeringWheelDeg / SPEC.steeringRatio) * DEG;
}

/** Ackermann angles (rad) of the left/right wheels for a mean steering angle `delta`. */
export function ackermannAngles(delta: number, wheelbase = SPEC.wheelbaseM, track = SPEC.trackM): { left: number; right: number } {
  if (Math.abs(delta) < 1e-5) return { left: delta, right: delta };
  const r = wheelbase / Math.tan(delta);
  // r > 0: left turn (the left wheel is the inner one).
  return {
    left: Math.atan(wheelbase / (r - track / 2)),
    right: Math.atan(wheelbase / (r + track / 2)),
  };
}

export interface FrenetPose {
  s: number;
  d: number;
  headingRel: number;
}

export interface LateralOutput extends FrenetPose {
  yawRateRadS: number;
  lateralAccelerationMps2: number;
}

/**
 * Integrates the Frenet pose:
 *   ṡ = v cos ψr / (1 − κ d),  ḋ = v sin ψr,  ψ̇r = ω − κ ṡ
 * with ω = v tan δ / (L (1 + K v²)), limited by lateral grip.
 */
export function stepFrenet(
  pose: FrenetPose,
  speedMps: number,
  deltaRad: number,
  curvature: number,
  frictionCoefficient: number,
  dt: number,
): LateralOutput {
  const v = speedMps;
  let omega = (v * Math.tan(deltaRad)) / (SPEC.wheelbaseM * (1 + UNDERSTEER_GRADIENT * v * v));
  const latLimit = frictionCoefficient * G * 0.95;
  if (Math.abs(v * omega) > latLimit) omega = (Math.sign(omega) * latLimit) / Math.max(Math.abs(v), 0.1);
  const denom = Math.max(1 - curvature * pose.d, 0.2);
  const sDot = (v * Math.cos(pose.headingRel)) / denom;
  const dDot = v * Math.sin(pose.headingRel);
  const psiDot = omega - curvature * sDot;
  return {
    s: pose.s + sDot * dt,
    d: pose.d + dDot * dt,
    headingRel: pose.headingRel + psiDot * dt,
    yawRateRadS: omega,
    lateralAccelerationMps2: v * omega,
  };
}

/** Tire–road friction coefficient: dry ≈ 1.0; wet drops with rain intensity. */
export function roadFriction(rainIntensity: number, offRoad: boolean): number {
  const wet = 1 - 0.3 * clamp(rainIntensity * 1.4, 0, 1);
  return offRoad ? wet * 0.6 : wet;
}

export const STANDSTILL_MPS = kphToMps(0.5);
