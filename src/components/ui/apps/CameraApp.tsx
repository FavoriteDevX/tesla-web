// App Câmeras: seleção de câmera, sobreposição com data/hora e gravação (dashcam/Sentry),
// linhas-guia que acompanham o volante na câmera traseira.

import { useCarStore } from '@/store/carStore';
import { useUiStore, type CameraView } from '@/store/uiStore';
import { CameraFeed } from '@/components/3d/scene/CameraFeed';
import { AppWindow } from './AppWindow';
import { Segmented } from '../primitives';
import { clockString } from '../format';

function GuideLines() {
  const wheel = useCarStore((s) => s.drive.steeringWheelDeg);
  // Curvatura das guias proporcional ao volante (espelhada como a imagem traseira).
  const bend = Math.max(-1, Math.min(1, wheel / 360)) * 140;
  const path = (x0: number, x1: number) => `M ${x0} 100 Q ${(x0 + x1) / 2 + bend * 0.5} 62 ${x1 + bend} 36`;
  return (
    <svg viewBox="0 0 400 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 w-full">
      <path d={path(70, 150)} stroke="#f5d300" strokeWidth="3" fill="none" />
      <path d={path(330, 250)} stroke="#f5d300" strokeWidth="3" fill="none" />
      <path d={`M ${95 + bend * 0.1} 82 L ${305 + bend * 0.1} 82`} stroke="#e82127" strokeWidth="3" />
    </svg>
  );
}

export function CameraApp() {
  const view = useUiStore((s) => s.cameraView);
  const set = useUiStore((s) => s.set);
  const gear = useCarStore((s) => s.drive.gear);
  const time = useCarStore((s) => clockString(s.environment.timeOfDayH));
  const sentry = useCarStore((s) => s.body.sentryMode);
  const rearDistance = useCarStore((s) => s.world.parkAssistRearM);
  return (
    <AppWindow title="Câmeras" size="lg">
      <div className="flex h-full flex-col gap-3 p-4">
        <Segmented<CameraView>
          value={view}
          onChange={(v) => set({ cameraView: v })}
          options={[
            ['front', 'Frontal'],
            ['rear', 'Traseira'],
            ['left', 'Repetidora esq.'],
            ['right', 'Repetidora dir.'],
          ]}
        />
        <div className="relative min-h-0 flex-1 overflow-hidden rounded-2xl bg-black">
          <CameraFeed view={view} />
          <div className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 120px rgba(0,0,0,0.65)' }} />
          {view === 'rear' && (gear === 'R' || gear === 'P') && <GuideLines />}
          <div className="tabular absolute left-3 top-3 rounded-md bg-black/55 px-2 py-1 text-xs text-white">
            {view === 'front' ? 'FRONTAL' : view === 'rear' ? 'TRASEIRA' : view === 'left' ? 'REPETIDORA ESQ.' : 'REPETIDORA DIR.'} · {time}
          </div>
          <div className="absolute right-3 top-3 flex items-center gap-1.5 rounded-md bg-black/55 px-2 py-1 text-xs text-white">
            <span className="h-2 w-2 animate-pulse rounded-full bg-ui-alert" /> {sentry ? 'SENTRY' : 'DASHCAM'}
          </div>
          {view === 'rear' && rearDistance !== null && (
            <div className="tabular absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-sm font-semibold text-white">
              {Math.round(rearDistance * 100)} cm
            </div>
          )}
        </div>
      </div>
    </AppWindow>
  );
}
