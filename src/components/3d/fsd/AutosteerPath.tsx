// Planned Autosteer trajectory (blue band ahead of the ego) + highlighted target-lane
// lines. Geometry updated in place every frame, anchored at the ego position.

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { VEHICLE_SPEC as SPEC } from '@/config/vehicleSpec';
import { useCarStore } from '@/store/carStore';
import { LANE_WIDTH_M, laneCenterD, road } from '@/sim/road';

const SAMPLES = 48;
const LENGTH_M = 75;
const tmp = { x: 0, z: 0, heading: 0 };

function makeRibbon(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SAMPLES + 1) * 2 * 3), 3));
  g.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array((SAMPLES + 1) * 2), 1));
  const idx: number[] = [];
  for (let i = 0; i < SAMPLES; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  g.setIndex(idx);
  return g;
}

function ribbonMaterial(color: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 0.85 } },
    vertexShader: /* glsl */ `
      attribute float alpha;
      varying float vAlpha;
      void main() { vAlpha = alpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uOpacity; varying float vAlpha;
      void main() { gl_FragColor = vec4(uColor, vAlpha * uOpacity); }`,
  });
}

export function AutosteerPath({ color, warning }: { color: string; warning: string }) {
  const path = useRef<THREE.Mesh>(null);
  const leftLine = useRef<THREE.Mesh>(null);
  const rightLine = useRef<THREE.Mesh>(null);
  const geos = useMemo(() => ({ path: makeRibbon(), left: makeRibbon(), right: makeRibbon() }), []);
  const mats = useMemo(() => ({ path: ribbonMaterial(color), left: ribbonMaterial(color), right: ribbonMaterial(color) }), [color]);
  const warnColor = useMemo(() => new THREE.Color(warning), [warning]);
  const baseColor = useMemo(() => new THREE.Color(color), [color]);
  useEffect(
    () => () => {
      Object.values(geos).forEach((g) => g.dispose());
      Object.values(mats).forEach((m) => m.dispose());
    },
    [geos, mats],
  );

  useFrame(() => {
    const s = useCarStore.getState();
    const ap = s.autopilot;
    const active = ap.mode === 'autosteer' && s.drive.gear === 'D';
    for (const m of [path.current, leftLine.current, rightLine.current]) if (m) m.visible = active;
    if (!active) return;
    const w = s.world;
    const ox = w.egoX;
    const oz = w.egoZ;
    const targetLane = ap.laneChange?.targetLane ?? ap.targetLane;
    const write = (geo: THREE.BufferGeometry, dAt: (i: number, sAt: number) => number, halfWidth: number, alphaAt: (t: number) => number, s0: number) => {
      const pos = geo.getAttribute('position') as THREE.BufferAttribute;
      const alpha = geo.getAttribute('alpha') as THREE.BufferAttribute;
      for (let i = 0; i <= SAMPLES; i++) {
        const t = i / SAMPLES;
        const sAt = s0 + t * LENGTH_M;
        const d = dAt(i, sAt);
        road.toWorld(sAt, d + halfWidth, tmp);
        pos.setXYZ(i * 2, tmp.x - ox, 0.03, tmp.z - oz);
        road.toWorld(sAt, d - halfWidth, tmp);
        pos.setXYZ(i * 2 + 1, tmp.x - ox, 0.03, tmp.z - oz);
        const a = alphaAt(t);
        alpha.setX(i * 2, a);
        alpha.setX(i * 2 + 1, a);
      }
      pos.needsUpdate = true;
      alpha.needsUpdate = true;
      geo.computeBoundingSphere();
    };
    const s0 = w.egoS + SPEC.lengthM / 2 - 0.3;
    // Path: starts at the current position and converges to the planned d within ~20 m.
    write(
      geos.path,
      (_i, sAt) => {
        const k = Math.min(1, (sAt - s0) / 20);
        const blend = k * k * (3 - 2 * k);
        return w.egoD + (ap.plannedTargetD - w.egoD) * blend;
      },
      0.9,
      (t) => (t < 0.08 ? t / 0.08 : 1) * (1 - t) * 0.75,
      s0,
    );
    const center = laneCenterD(targetLane);
    const lineAlpha = (t: number) => Math.sin(Math.PI * Math.min(1, t * 1.2)) * 0.9;
    write(geos.left, () => center + LANE_WIDTH_M / 2, 0.09, lineAlpha, w.egoS - 6);
    write(geos.right, () => center - LANE_WIDTH_M / 2, 0.09, lineAlpha, w.egoS - 6);
    const lcDir = ap.laneChange && !ap.laneChange.started ? ap.laneChange.direction : null;
    mats.left.uniforms.uColor.value.copy(lcDir === 'left' && ap.blindSpotLeft ? warnColor : baseColor);
    mats.right.uniforms.uColor.value.copy(lcDir === 'right' && ap.blindSpotRight ? warnColor : baseColor);
    for (const m of [path.current, leftLine.current, rightLine.current]) m?.position.set(ox, 0, oz);
  });

  return (
    <group name="autosteer">
      <mesh ref={path} geometry={geos.path} material={mats.path} frustumCulled={false} renderOrder={2} />
      <mesh ref={leftLine} geometry={geos.left} material={mats.left} frustumCulled={false} renderOrder={2} />
      <mesh ref={rightLine} geometry={geos.right} material={mats.right} frustumCulled={false} renderOrder={2} />
    </group>
  );
}
