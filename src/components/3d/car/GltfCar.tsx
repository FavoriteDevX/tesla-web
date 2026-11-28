// Carro a partir de um GLB externo (opcional). Os nós são localizados pelos nomes de
// config/vehicleModel.ts e recebem as mesmas animações do modelo procedural.

import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { VEHICLE_MODEL } from '@/config/vehicleModel';
import type { ClosureId } from '@/types/vehicle';
import { ackermannAngles } from '@/sim/dynamics';
import { useCarStore } from '@/store/carStore';

const CLOSURE_NODES: [ClosureId, keyof typeof VEHICLE_MODEL.nodeNames, THREE.Euler][] = [
  ['frontLeft', 'doorFrontLeft', new THREE.Euler(0, -1.1, 0)],
  ['frontRight', 'doorFrontRight', new THREE.Euler(0, 1.1, 0)],
  ['rearLeft', 'doorRearLeft', new THREE.Euler(0, -1.1, 0)],
  ['rearRight', 'doorRearRight', new THREE.Euler(0, 1.1, 0)],
  ['frunk', 'frunk', new THREE.Euler(0.9, 0, 0)],
  ['trunk', 'trunk', new THREE.Euler(-1.35, 0, 0)],
  ['chargePort', 'chargePort', new THREE.Euler(0, -1.8, 0)],
];

export function GltfCar() {
  const { scene } = useGLTF(VEHICLE_MODEL.gltfUrl);
  const { root, nodes, rest } = useMemo(() => {
    const root = scene.clone(true);
    const find = (name: string) => root.getObjectByName(name) ?? null;
    const n = VEHICLE_MODEL.nodeNames;
    const nodes = {
      closures: CLOSURE_NODES.map(([id, key, euler]) => ({ id, node: find(n[key]), euler })),
      wheels: [n.wheelFrontLeft, n.wheelFrontRight, n.wheelRearLeft, n.wheelRearRight].map(find),
      steering: find(n.steeringWheel),
    };
    const rest = new Map<THREE.Object3D, THREE.Euler>();
    root.traverse((o) => rest.set(o, o.rotation.clone()));
    return { root, nodes, rest };
  }, [scene]);

  useFrame(() => {
    const s = useCarStore.getState();
    for (const c of nodes.closures) {
      if (!c.node) continue;
      const base = rest.get(c.node);
      const p = THREE.MathUtils.smootherstep(s.body.closures[c.id].position, 0, 1);
      if (base) c.node.rotation.set(base.x + c.euler.x * p, base.y + c.euler.y * p, base.z + c.euler.z * p);
    }
    const { left, right } = ackermannAngles(THREE.MathUtils.degToRad(s.drive.roadWheelDeg));
    nodes.wheels.forEach((w, i) => {
      if (!w) return;
      const base = rest.get(w);
      w.rotation.set((base?.x ?? 0) - s.drive.wheelRotationRad, (base?.y ?? 0) + (i === 0 ? left : i === 1 ? right : 0), base?.z ?? 0, 'YXZ');
    });
    if (nodes.steering) nodes.steering.rotation.z = THREE.MathUtils.degToRad(s.drive.steeringWheelDeg);
  });

  return <primitive object={root} scale={VEHICLE_MODEL.gltfScale} rotation={[0, VEHICLE_MODEL.gltfYawOffset, 0]} />;
}
