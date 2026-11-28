// Porta de carregamento (traseira esquerda): tampa articulada, LED de status e cabo
// conectado quando há carregador. Cores do LED seguem o estado da sessão de carga.

import { useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useCarStore } from '@/store/carStore';
import type { ChargePortLed } from '@/types/vehicle';
import { surfacePoint } from './bodyGeometry';
import { MATERIALS, getGlowTexture, lightMaterial, paintMaterial } from './materials';

const PORT_U = 4.3;
const PORT_Q = 17.2;

const LED_COLOR: Record<ChargePortLed, string> = {
  off: '#000000',
  white: '#f2f6ff',
  blue: '#2f7bff',
  greenPulse: '#30d158',
  green: '#30d158',
  amber: '#f5a623',
};

export function ChargePort({ interactive }: { interactive: boolean }) {
  const paintColor = useCarStore((s) => s.settings.paintColor);
  const cable = useCarStore((s) => s.charging.cable);
  const { pos, quat, cableGeometry } = useMemo(() => {
    const p = surfacePoint(PORT_U, PORT_Q, -1, 0.002);
    const pu = surfacePoint(PORT_U + 0.01, PORT_Q, -1).sub(surfacePoint(PORT_U - 0.01, PORT_Q, -1)).normalize();
    const n = surfacePoint(PORT_U, PORT_Q, -1, 0.05).sub(surfacePoint(PORT_U, PORT_Q, -1)).normalize();
    const up = new THREE.Vector3().crossVectors(pu, n).normalize();
    const m = new THREE.Matrix4().makeBasis(pu, up, n);
    const q = new THREE.Quaternion().setFromRotationMatrix(m);
    const curve = new THREE.CatmullRomCurve3([
      p.clone().addScaledVector(n, 0.06),
      p.clone().addScaledVector(n, 0.25).add(new THREE.Vector3(0, -0.05, 0.05)),
      new THREE.Vector3(p.x - 0.55, 0.25, p.z + 0.35),
      new THREE.Vector3(p.x - 1.1, 0.03, p.z + 0.9),
      new THREE.Vector3(p.x - 1.8, 0.03, p.z + 1.6),
    ]);
    return { pos: p, quat: q, cableGeometry: new THREE.TubeGeometry(curve, 48, 0.018, 8, false) };
  }, []);

  const flap = useRef<THREE.Group>(null);
  const led = useMemo(() => lightMaterial('#000000', 0), []);
  const glow = useRef<THREE.Sprite>(null);

  useFrame(({ clock }) => {
    const s = useCarStore.getState();
    const p = s.body.closures.chargePort.position;
    if (flap.current) flap.current.rotation.y = -THREE.MathUtils.smootherstep(p, 0, 1) * 1.9;
    const state = s.charging.portLed;
    const pulse = state === 'greenPulse' ? 0.55 + 0.45 * Math.sin(clock.elapsedTime * 3) : 1;
    led.emissive.set(LED_COLOR[state]);
    led.emissiveIntensity = state === 'off' || p < 0.3 ? 0 : 3 * pulse;
    if (glow.current) {
      glow.current.visible = state !== 'off' && p > 0.3;
      (glow.current.material as THREE.SpriteMaterial).color.set(LED_COLOR[state]);
      (glow.current.material as THREE.SpriteMaterial).opacity = 0.7 * pulse;
    }
  });

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (!interactive || e.delta > 6) return;
    e.stopPropagation();
    useCarStore.getState().toggleClosure('chargePort');
  };

  return (
    <group>
      <group position={pos} quaternion={quat} onClick={onClick}>
        {/* Receptáculo e LED. */}
        <mesh position={[0, 0, -0.004]} material={MATERIALS.trimBlack}>
          <circleGeometry args={[0.045, 24]} />
        </mesh>
        <mesh position={[0, 0.0, -0.002]} material={led}>
          <ringGeometry args={[0.03, 0.04, 24]} />
        </mesh>
        <sprite ref={glow} position={[0, 0, 0.03]} scale={0.18}>
          <spriteMaterial map={getGlowTexture()} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
        {/* Tampa com dobradiça na borda dianteira. */}
        <group ref={flap} position={[-0.055, 0, 0.002]}>
          <mesh position={[0.055, 0, 0]} material={paintMaterial(paintColor)}>
            <planeGeometry args={[0.11, 0.08]} />
          </mesh>
        </group>
      </group>
      {cable && <mesh geometry={cableGeometry} material={MATERIALS.chargeCable} />}
    </group>
  );
}
