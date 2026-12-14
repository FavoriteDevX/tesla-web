// Exterior car lighting: lenses and DRLs glued to the surface, tail lights with brake,
// amber turn signals, reverse light, additive halos and volumetric beam + headlight SpotLights.

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useCarStore } from '@/store/carStore';
import { buildSurfaceRibbon, surfacePoint } from './bodyGeometry';
import { MATERIALS, getGlowTexture, lightMaterial } from './materials';

const lerp = THREE.MathUtils.lerp;

function beamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color('#dfe9ff') }, uIntensity: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float edge = pow(abs(dot(normalize(vNormal), normalize(vView))), 1.4);
        float a = pow(vUv.y, 2.2) * edge * uIntensity;
        gl_FragColor = vec4(uColor * a, a);
      }`,
  });
}

export function CarLights() {
  const parts = useMemo(() => {
    const sides = [-1, 1] as const;
    const head = sides.map((side) => ({
      side,
      lens: buildSurfaceRibbon(0.06, 0.44, (t) => lerp(14.6, 17.2, t), (t) => lerp(16.2, 19.2, t), side, 0.004),
      drl: buildSurfaceRibbon(0.08, 0.42, (t) => lerp(15.7, 18.5, t), (t) => lerp(16.1, 18.95, t), side, 0.007),
      turn: buildSurfaceRibbon(0.37, 0.44, (t) => lerp(16.6, 17.0, t), (t) => lerp(18.6, 19.1, t), side, 0.008, 4, 2),
      repeater: buildSurfaceRibbon(1.2, 1.28, () => 14.2, () => 14.9, side, 0.004, 3, 1),
      center: surfacePoint(0.22, 16.8, side, 0.03),
    }));
    const tail = sides.map((side) => ({
      side,
      lens: buildSurfaceRibbon(4.36, 4.712, (t) => lerp(17.4, 13.6, t), (t) => lerp(20.6, 18.2, t), side, 0.004),
      brake: buildSurfaceRibbon(4.5, 4.705, (t) => lerp(17.6, 14.4, t), (t) => lerp(19.4, 16.6, t), side, 0.007),
      turn: buildSurfaceRibbon(4.37, 4.47, (t) => lerp(17.8, 17.0, t), (t) => lerp(20.0, 19.4, t), side, 0.008, 5, 2),
      reverse: buildSurfaceRibbon(4.62, 4.70, () => 10.6, () => 11.6, side, 0.006, 4, 1),
      center: surfacePoint(4.64, 16.4, side, 0.04),
    }));
    return { head, tail };
  }, []);

  const mats = useMemo(
    () => ({
      drl: lightMaterial('#ffffff'),
      tail: lightMaterial('#ff1a1a'),
      brake: lightMaterial('#ff2020'),
      reverse: lightMaterial('#ffffff'),
      beam: beamMaterial(),
    }),
    [],
  );
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);

  const glowTex = getGlowTexture();
  const headGlow = useRef<THREE.Sprite[]>([]);
  const brakeGlow = useRef<THREE.Sprite[]>([]);
  const spots = useRef<THREE.SpotLight[]>([]);
  const beams = useRef<THREE.Mesh[]>([]);

  const beamGeometry = useMemo(() => {
    const g = new THREE.ConeGeometry(4.2, 22, 32, 1, true);
    g.translate(0, -11, 0);
    g.rotateX(Math.PI / 2);
    return g;
  }, []);

  const turnRefs = useRef<THREE.Mesh[]>([]);
  const turnMaterials = useMemo(() => [0, 1, 2, 3, 4, 5].map(() => lightMaterial('#ffa21a')), []);
  useEffect(() => () => turnMaterials.forEach((m) => m.dispose()), [turnMaterials]);

  useFrame(() => {
    const st = useCarStore.getState();
    const l = st.lights;
    const blink = l.blinkerOn;
    const leftTurn = blink && (l.turnSignal === 'left' || l.hazards);
    const rightTurn = blink && (l.turnSignal === 'right' || l.hazards);
    mats.drl.emissiveIntensity = l.drlOn || l.lowBeamOn ? 3.2 : l.positionLightsOn ? 1.2 : 0;
    mats.tail.emissiveIntensity = l.positionLightsOn ? 1.4 : 0.05;
    mats.brake.emissiveIntensity = l.brakeLightsOn ? 5 : l.positionLightsOn ? 1.1 : 0.05;
    mats.reverse.emissiveIntensity = l.reverseLightsOn ? 4 : 0;
    const beam = l.lowBeamOn ? (l.highBeamOn ? 0.5 : 0.3) : 0;
    mats.beam.uniforms.uIntensity.value = beam;
    // Volumetric beam only in the driving scene (in the showroom it looks like a smudge).
    for (const b of beams.current) if (b) b.visible = beam > 0 && st.drive.gear !== 'P';
    for (const s of spots.current) {
      if (!s) continue;
      s.visible = l.lowBeamOn && st.drive.gear !== 'P';
      s.intensity = l.highBeamOn ? 220 : 120;
      s.distance = l.highBeamOn ? 90 : 55;
      s.angle = l.highBeamOn ? 0.42 : 0.5;
    }
    for (const g of headGlow.current) {
      if (!g) continue;
      g.visible = l.lowBeamOn || l.drlOn;
      g.scale.setScalar(l.lowBeamOn ? 0.5 : 0.22);
      (g.material as THREE.SpriteMaterial).opacity = l.lowBeamOn ? 0.85 : 0.45;
    }
    for (const g of brakeGlow.current) {
      if (!g) continue;
      g.visible = l.brakeLightsOn || l.positionLightsOn;
      g.scale.setScalar(l.brakeLightsOn ? 0.75 : 0.35);
      (g.material as THREE.SpriteMaterial).opacity = l.brakeLightsOn ? 0.9 : 0.35;
    }
    turnRefs.current.forEach((m, i) => {
      if (!m) return;
      const on = i % 2 === 0 ? leftTurn : rightTurn;
      (m.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? 5 : 0;
    });
  });

  return (
    <group name="lights">
      {parts.head.map((h, i) => (
        <group key={`h${h.side}`}>
          <mesh geometry={h.lens} material={MATERIALS.lens} />
          <mesh geometry={h.drl} material={mats.drl} />
          <mesh ref={(m) => { if (m) turnRefs.current[i === 0 ? 0 : 1] = m; }} geometry={h.turn} material={turnMaterials[i]} />
          <mesh ref={(m) => { if (m) turnRefs.current[i === 0 ? 2 : 3] = m; }} geometry={h.repeater} material={turnMaterials[2 + i]} />
          <sprite
            ref={(s) => { if (s) headGlow.current[i] = s; }}
            position={h.center}
            scale={0.55}
          >
            <spriteMaterial map={glowTex} color="#eaf1ff" transparent opacity={0.85} depthWrite={false} blending={THREE.AdditiveBlending} />
          </sprite>
          <spotLight
            ref={(s) => {
              if (s) {
                // Target as a child of the light: follows the car and points 25 m ahead, on the ground.
                spots.current[i] = s;
                s.add(s.target);
                s.target.position.set(h.center.x * 0.2, -h.center.y, -25);
              }
            }}
            position={h.center}
            color="#e8efff"
            penumbra={0.6}
            decay={1.3}
            visible={false}
          />
          <mesh ref={(m) => { if (m) beams.current[i] = m; }} geometry={beamGeometry} material={mats.beam} position={h.center} rotation={[-0.06, 0, 0]} visible={false} />
        </group>
      ))}
      {parts.tail.map((t, i) => (
        <group key={`t${t.side}`}>
          <mesh geometry={t.lens} material={mats.tail} />
          <mesh geometry={t.brake} material={mats.brake} />
          <mesh ref={(m) => { if (m) turnRefs.current[i === 0 ? 4 : 5] = m; }} geometry={t.turn} material={turnMaterials[4 + i]} />
          <mesh geometry={t.reverse} material={mats.reverse} />
          <sprite ref={(s) => { if (s) brakeGlow.current[i] = s; }} position={t.center} scale={0.4}>
            <spriteMaterial map={glowTex} color="#ff2a2a" transparent opacity={0.5} depthWrite={false} blending={THREE.AdditiveBlending} />
          </sprite>
        </group>
      ))}
    </group>
  );
}
