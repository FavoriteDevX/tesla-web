// Posições de câmera do modo estacionado.

import * as THREE from 'three';

// Vistas pré-definidas (?cam=side|front|rear|top|threeQuarter|rearQuarter) para demonstração.
const VIEWS: Record<string, [number, number, number]> = {
  threeQuarter: [-5.2, 2.5, -5.4],
  side: [-8.2, 1.05, 0],
  front: [0, 1.25, -8],
  rear: [0, 1.6, 8],
  top: [0, 10.5, 0.01],
  rearQuarter: [5.4, 2.4, 5.6],
  rearLeft: [-5.0, 2.1, 5.4],
};
const requested = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('cam') : null;
export const PARKED_CAMERA = new THREE.Vector3(...(VIEWS[requested ?? ''] ?? VIEWS.threeQuarter));
export const PARKED_TARGET = new THREE.Vector3(0, 0.72, 0);
