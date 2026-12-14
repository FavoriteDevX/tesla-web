// Painel esquerdo (35%): visualização 3D com indicadores sobrepostos, seletor de marchas na
// borda, alertas e (opcional) controles virtuais de direção.

import { CarScene } from '@/components/3d/scene/CarScene';
import { VirtualDrivingControls } from '@/components/controls/VirtualDrivingControls';
import { useUiStore } from '@/store/uiStore';
import { AlertStack } from './AlertStack';
import { GearSelector } from './GearSelector';
import { StatusCluster } from './StatusCluster';

export function LeftPanel() {
  const showControls = useUiStore((s) => s.showVirtualControls);
  return (
    <section className="relative h-full overflow-hidden" style={{ background: 'var(--left-bg)' }} aria-label="Visualização do veículo">
      <CarScene />
      <StatusCluster />
      <GearSelector />
      <AlertStack className="absolute inset-x-4 top-[268px]" />
      {showControls && <VirtualDrivingControls />}
    </section>
  );
}
