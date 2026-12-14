// Câmera: órbita suave (touch/mouse) em P; perseguição traseira-superior em D/R/N, com
// transição animada entre os modos. A cena é ego-cêntrica: o carro está na origem.

import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useCarStore } from '@/store/carStore';
import { PARKED_CAMERA, PARKED_TARGET } from './cameraPresets';

const CHASE_CAMERA = new THREE.Vector3(0, 5.6, 9.4);
const CHASE_TARGET = new THREE.Vector3(0, 0, -5.5);

export function CameraRig({ parked }: { parked: boolean }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const camera = useThree((s) => s.camera);
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  // Painel estreito (retrato) → afasta a câmera para o carro caber na largura.
  const parkedPose = PARKED_CAMERA.clone().multiplyScalar(Math.min(2.3, Math.max(1, 0.9 / aspect)));
  const transition = useRef(0);
  const lookAt = useRef(new THREE.Vector3().copy(parked ? PARKED_TARGET : CHASE_TARGET));

  useEffect(() => {
    transition.current = 1;
    if (controls.current) controls.current.enabled = false;
  }, [parked]);

  useFrame((_, dt) => {
    const k = 1 - Math.exp(-dt * 3.2);
    if (parked) {
      if (transition.current > 0) {
        camera.position.lerp(parkedPose, k);
        lookAt.current.lerp(PARKED_TARGET, k);
        camera.lookAt(lookAt.current);
        transition.current = Math.max(0, transition.current - dt * 0.9);
        if (camera.position.distanceTo(parkedPose) < 0.05) transition.current = 0;
        if (transition.current === 0 && controls.current) {
          controls.current.target.copy(PARKED_TARGET);
          controls.current.enabled = true;
          controls.current.update();
        }
      }
      return;
    }
    // Perseguição: leve "respiração" de altura com a velocidade (sensação de movimento).
    const v = Math.abs(useCarStore.getState().drive.speedMps);
    // Painel em retrato: câmera mais alta e afastada, mostrando mais pista à frente.
    const portrait = Math.min(1.45, Math.max(1, 0.75 / aspect));
    const desired = CHASE_CAMERA.clone().multiplyScalar(portrait).add(new THREE.Vector3(0, Math.min(v / 40, 1) * 0.7, Math.min(v / 40, 1) * 1.2));
    camera.position.lerp(desired, transition.current > 0 ? k : 1 - Math.exp(-dt * 6));
    lookAt.current.lerp(CHASE_TARGET, k);
    camera.lookAt(lookAt.current);
    transition.current = Math.max(0, transition.current - dt * 0.8);
  });

  return (
    <OrbitControls
      ref={controls}
      enabled={parked}
      makeDefault={false}
      target={PARKED_TARGET}
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.6}
      zoomSpeed={0.7}
      minDistance={4.2}
      maxDistance={20}
      minPolarAngle={0.25}
      maxPolarAngle={1.47}
    />
  );
}
