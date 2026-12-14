// Complete wheel: tire (LatheGeometry), aero rim (ExtrudeGeometry with windows),
// brake disc and caliper. The outer group steers; the inner one spins with speed.

import { forwardRef, useMemo } from 'react';
import * as THREE from 'three';
import { VEHICLE_SPEC as SPEC } from '@/config/vehicleSpec';
import { MATERIALS } from './materials';

const R = SPEC.wheelRadiusM;
const W = SPEC.tireWidthM;
const RIM_R = 0.2286;

function tireGeometry(): THREE.BufferGeometry {
  const hw = W / 2;
  const rr = 0.035;
  const pts: THREE.Vector2[] = [];
  // Profile (radius, axis): inner bead → sidewall → shoulder → tread → shoulder → sidewall → bead.
  pts.push(new THREE.Vector2(RIM_R, -hw + 0.012));
  pts.push(new THREE.Vector2((RIM_R + R - rr) / 2, -hw - 0.006));
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2);
    pts.push(new THREE.Vector2(R - rr + rr * Math.sin(a), -hw + rr - rr * Math.cos(a)));
  }
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2);
    pts.push(new THREE.Vector2(R - rr + rr * Math.cos(a), hw - rr + rr * Math.sin(a)));
  }
  pts.push(new THREE.Vector2((RIM_R + R - rr) / 2, hw + 0.006));
  pts.push(new THREE.Vector2(RIM_R, hw - 0.012));
  const g = new THREE.LatheGeometry(pts, 56);
  g.rotateZ(Math.PI / 2);
  return g;
}

function aeroRimGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, RIM_R - 0.006, 0, Math.PI * 2, false);
  const windows = 5;
  for (let i = 0; i < windows; i++) {
    const a0 = (i / windows) * Math.PI * 2 + 0.18;
    const a1 = a0 + (Math.PI * 2) / windows - 0.36;
    const hole = new THREE.Path();
    const rIn = 0.075;
    const rOut = RIM_R - 0.035;
    hole.absarc(0, 0, rOut, a0, a1, false);
    hole.absarc(0, 0, rIn, a1 - 0.12, a0 + 0.12, true);
    hole.closePath();
    shape.holes.push(hole);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 40 });
  // Extrusion along +Z → face pointing to +X (outer side of the right wheel).
  g.rotateY(Math.PI / 2);
  g.translate(W / 2 - 0.04, 0, 0);
  return g;
}

function barrelGeometry(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(RIM_R - 0.004, RIM_R - 0.004, W - 0.03, 40, 1, true);
  g.rotateZ(Math.PI / 2);
  return g;
}

let shared: {
  tire: THREE.BufferGeometry;
  rim: THREE.BufferGeometry;
  barrel: THREE.BufferGeometry;
  hub: THREE.BufferGeometry;
  disc: THREE.BufferGeometry;
  caliper: THREE.BufferGeometry;
} | null = null;

function getShared() {
  if (!shared) {
    const hub = new THREE.CylinderGeometry(0.055, 0.06, 0.02, 24);
    hub.rotateZ(Math.PI / 2);
    hub.translate(W / 2 - 0.012, 0, 0);
    const disc = new THREE.CylinderGeometry(0.165, 0.165, 0.028, 36);
    disc.rotateZ(Math.PI / 2);
    disc.translate(-0.02, 0, 0);
    const caliper = new THREE.BoxGeometry(0.06, 0.14, 0.1);
    caliper.translate(0.01, 0.1, 0.09);
    shared = { tire: tireGeometry(), rim: aeroRimGeometry(), barrel: barrelGeometry(), hub, disc, caliper };
  }
  return shared;
}

export interface WheelProps {
  /** +1 right wheel, −1 left (mirrors the rim outward). */
  side: 1 | -1;
  position: [number, number, number];
  rimStyle?: 'aero' | 'dark';
}

/** The ref points to the steering group; the `spin` child rotates. */
export const Wheel = forwardRef<THREE.Group, WheelProps>(function Wheel({ side, position, rimStyle = 'aero' }, ref) {
  const g = useMemo(getShared, []);
  return (
    <group ref={ref} position={position}>
      <group scale={[side, 1, 1]}>
        <mesh geometry={g.caliper} material={MATERIALS.caliper} />
        <group name="spin">
          <mesh geometry={g.tire} material={MATERIALS.rubber} castShadow />
          <mesh geometry={g.barrel} material={MATERIALS.rimDark} />
          <mesh geometry={g.rim} material={rimStyle === 'aero' ? MATERIALS.rimSilver : MATERIALS.rimDark} />
          <mesh geometry={g.hub} material={MATERIALS.trimBlack} />
          <mesh geometry={g.disc} material={MATERIALS.brakeDisc} />
        </group>
      </group>
    </group>
  );
});
