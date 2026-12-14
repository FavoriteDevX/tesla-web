// App Mídia: estações de música generativa, faixas, capa gerada, controles e progresso.

import { useEffect, useState } from 'react';
import { Pause, Play, Radio, SkipBack, SkipForward } from 'lucide-react';
import { useUiStore } from '@/store/uiStore';
import { AppWindow } from './AppWindow';
import { STATIONS, TRACK_LENGTH_S, TRACK_TITLES, musicEngine } from './media/engine';
import { useNowPlaying } from './media/useNowPlaying';

function useProgress(playing: boolean): number {
  const [pos, setPos] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setPos(musicEngine.position()), 500);
    return () => window.clearInterval(t);
  }, [playing]);
  return Math.min(pos, TRACK_LENGTH_S);
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function MediaApp() {
  const np = useNowPlaying();
  const pos = useProgress(np.playing);
  return (
    <AppWindow title="Mídia">
      <div className="flex h-full gap-6 p-5">
        <div className="flex w-[46%] min-w-0 flex-col">
          <div className="flex gap-4">
            <img src={np.cover} alt="" className="h-28 w-28 shrink-0 rounded-2xl" />
            <div className="min-w-0 pt-1">
              <div className="truncate text-lg font-semibold">{np.title}</div>
              <div className="truncate text-sm text-ui-muted">
                {np.station.name} · {np.station.genre}
              </div>
              <div className="mt-1 text-xs text-ui-muted">Música generativa em tempo real</div>
            </div>
          </div>
          <div className="mt-4">
            <div className="relative h-1.5 rounded-full bg-ui-surface-3">
              <div className="absolute inset-y-0 left-0 rounded-full bg-ui-text" style={{ width: `${(pos / TRACK_LENGTH_S) * 100}%` }} />
            </div>
            <div className="tabular mt-1 flex justify-between text-xs text-ui-muted">
              <span>{mmss(pos)}</span>
              <span>{mmss(TRACK_LENGTH_S)}</span>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-center gap-6">
            <button type="button" aria-label="Anterior" onClick={np.prev} className="flex h-12 w-12 items-center justify-center rounded-full hover:bg-ui-surface-2">
              <SkipBack size={24} />
            </button>
            <button type="button" aria-label={np.playing ? 'Pausar' : 'Tocar'} onClick={np.toggle} className="flex h-14 w-14 items-center justify-center rounded-full bg-ui-text text-ui-bg">
              {np.playing ? <Pause size={26} /> : <Play size={26} className="ml-1" />}
            </button>
            <button type="button" aria-label="Próxima" onClick={np.next} className="flex h-12 w-12 items-center justify-center rounded-full hover:bg-ui-surface-2">
              <SkipForward size={24} />
            </button>
          </div>
        </div>
        <div className="no-scrollbar min-w-0 flex-1 overflow-y-auto">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-ui-muted">Estações</h3>
          <div className="grid grid-cols-2 gap-2">
            {STATIONS.map((st, i) => (
              <button
                key={st.name}
                type="button"
                onClick={() => np.selectStation(i)}
                className={`flex min-h-14 items-center gap-3 rounded-xl px-3 text-left ${i === np.stationIndex ? 'bg-ui-accent text-white' : 'bg-ui-surface-2'}`}
              >
                <Radio size={18} />
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{st.name}</div>
                  <div className="truncate text-xs opacity-70">{st.genre}</div>
                </div>
              </button>
            ))}
          </div>
          <h3 className="mb-2 mt-4 text-xs font-semibold uppercase tracking-[0.12em] text-ui-muted">Faixas</h3>
          {TRACK_TITLES[np.stationIndex % STATIONS.length].map((t, i) => (
            <button key={t} type="button" onClick={() => np.selectTrack(i)} className={`flex min-h-11 w-full items-center justify-between rounded-xl px-3 text-left text-sm ${i === np.track ? 'font-semibold text-ui-accent' : ''} hover:bg-ui-surface-2`}>
              <span>{t}</span>
              <span className="tabular text-xs text-ui-muted">{mmss(TRACK_LENGTH_S)}</span>
            </button>
          ))}
        </div>
      </div>
    </AppWindow>
  );
}

/** Mini player no canto do mapa quando há música e o app está fechado. */
export function MiniPlayer() {
  const np = useNowPlaying();
  const open = useUiStore((s) => s.openAppAt);
  return (
    <div className="panel pointer-events-auto flex w-[300px] items-center gap-3 rounded-2xl p-2 pr-3">
      <button type="button" onClick={() => open('media')} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label="Abrir Mídia">
        <img src={np.cover} alt="" className="h-12 w-12 rounded-xl" />
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{np.title}</div>
          <div className="truncate text-xs text-ui-muted">{np.station.name}</div>
        </div>
      </button>
      <button type="button" aria-label={np.playing ? 'Pausar' : 'Tocar'} onClick={np.toggle} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-ui-surface-2">
        {np.playing ? <Pause size={20} /> : <Play size={20} />}
      </button>
      <button type="button" aria-label="Próxima" onClick={np.next} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-ui-surface-2">
        <SkipForward size={20} />
      </button>
    </div>
  );
}
