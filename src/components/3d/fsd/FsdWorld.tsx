// Mundo da visualização de direção (D/R/N): rodovia, tráfego, cones, placas, caminho do
// Autosteer e chuva. Coordenadas de mundo — o pai aplica a transformação ego-cêntrica.

import { useCarStore } from '@/store/carStore';
import type { SceneTheme } from '@/theme/sceneTheme';
import { AutosteerPath } from './AutosteerPath';
import { RoadChunks } from './RoadChunks';
import { Cones, SpeedSigns } from './RoadsideObjects';
import { TrafficLayer } from './TrafficLayer';

export function FsdWorld({ theme }: { theme: SceneTheme }) {
  const wet = useCarStore((s) => Math.round(s.environment.rainIntensity * 10) / 10);
  return (
    <group name="fsd-world">
      <RoadChunks theme={theme} wet={wet} />
      <Cones />
      <SpeedSigns />
      <TrafficLayer theme={theme} />
      <AutosteerPath color={theme.autosteer} warning={theme.warning} />
    </group>
  );
}
