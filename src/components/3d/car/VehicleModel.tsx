// Seleciona o modelo do veículo: procedural (padrão) ou GLB, com fallback automático.

import { Component, Suspense, type ReactNode } from 'react';
import { VEHICLE_MODEL } from '@/config/vehicleModel';
import { GltfCar } from './GltfCar';
import { ProceduralCar, type ProceduralCarProps } from './ProceduralCar';

class ModelBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn('[VehicleModel] GLB indisponível, usando modelo procedural.', error);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function VehicleModel(props: ProceduralCarProps) {
  const procedural = <ProceduralCar {...props} />;
  if (VEHICLE_MODEL.source !== 'gltf') return procedural;
  return (
    <ModelBoundary fallback={procedural}>
      <Suspense fallback={procedural}>
        <GltfCar />
      </Suspense>
    </ModelBoundary>
  );
}
