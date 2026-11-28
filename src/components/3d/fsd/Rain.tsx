// Chuva: gotas instanciadas (planos finos voltados para a câmera de perseguição) caindo num
// volume que acompanha o ego. Quantidade e opacidade seguem a intensidade do ambiente.

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useCarStore } from '@/store/carStore';

const COUNT = 900;
const AREA_X = 36;
const AREA_Z = 44;
const HEIGHT = 12;

export function Rain() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const { geo, mat, seeds } = useMemo(() => {
    const seeds = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      seeds[i * 3] = (Math.random() - 0.5) * AREA_X;
      seeds[i * 3 + 1] = Math.random() * HEIGHT;
      seeds[i * 3 + 2] = (Math.random() - 0.5) * AREA_Z - 10;
    }
    const geo = new THREE.PlaneGeometry(0.022, 0.55);
    const mat = new THREE.MeshBasicMaterial({ color: '#c3d2ea', transparent: true, opacity: 0.5, depthWrite: false, fog: false });
    return { geo, mat, seeds };
  }, []);
  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
    },
    [geo, mat],
  );
  const m = useMemo(() => new THREE.Matrix4(), []);
  const tilt = useMemo(() => new THREE.Quaternion(), []);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const scale = useMemo(() => new THREE.Vector3(1, 1, 1), []);

  useFrame((_, rawDt) => {
    // O primeiro quadro pode trazer um dt de segundos: limita para não "teleportar" as gotas.
    const dt = Math.min(rawDt, 0.1);
    const s = useCarStore.getState();
    const intensity = s.environment.rainIntensity;
    const inst = mesh.current;
    if (!inst) return;
    inst.visible = intensity > 0.03 && s.drive.gear !== 'P';
    if (!inst.visible) return;
    const active = Math.floor(COUNT * Math.min(1, intensity * 1.15));
    const fall = 15 * dt;
    const v = s.drive.speedMps;
    const drift = v * dt * 0.7;
    // Inclinação das gotas com o vento relativo.
    tilt.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.min(0.5, Math.abs(v) / 70));
    for (let i = 0; i < active; i++) {
      // Wrap por módulo: sempre volta ao volume, mesmo com passos grandes.
      const y = (((seeds[i * 3 + 1] - fall) % HEIGHT) + HEIGHT) % HEIGHT;
      const z = ((((seeds[i * 3 + 2] + drift + AREA_Z / 2 + 10) % AREA_Z) + AREA_Z) % AREA_Z) - AREA_Z / 2 - 10;
      seeds[i * 3 + 1] = y;
      seeds[i * 3 + 2] = z;
      pos.set(seeds[i * 3], y, z);
      m.compose(pos, tilt, scale);
      inst.setMatrixAt(i, m);
    }
    inst.count = active;
    inst.instanceMatrix.needsUpdate = true;
    mat.opacity = 0.25 + 0.35 * intensity;
  });

  return <instancedMesh ref={mesh} args={[geo, mat, COUNT]} frustumCulled={false} renderOrder={5} />;
}
