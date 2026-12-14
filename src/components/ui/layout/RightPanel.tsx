// Painel direito (65%): mapa em tela cheia + busca, navegação, controles, barra de status
// e janelas flutuantes de apps.

import { useUiStore } from '@/store/uiStore';
import { MapView } from '../map/MapView';
import { MapControls, NavCard, NavSearch, PoiCard } from '../map/NavPanels';
import { AppHost } from '../apps/AppHost';
import { MiniPlayer } from '../apps/MediaApp';
import { TopBar } from './TopBar';

export function RightPanel({ theme }: { theme: 'dark' | 'light' }) {
  const navigating = useUiStore((s) => s.destination !== null);
  const appOpen = useUiStore((s) => s.openApp !== null);
  const playing = useUiStore((s) => s.mediaPlaying);
  return (
    <section className="relative h-full overflow-hidden" aria-label="Mapa e apps">
      <MapView theme={theme} />
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-4 top-4 flex flex-col gap-3">
          {navigating ? <NavCard /> : <NavSearch />}
          {!appOpen && <PoiCard />}
        </div>
        <div className="absolute right-4 top-4 flex flex-col items-end gap-3">
          <TopBar />
          {!appOpen && <MapControls />}
        </div>
        {playing && !appOpen && (
          <div className="absolute bottom-4 left-4">
            <MiniPlayer />
          </div>
        )}
        <AppHost />
      </div>
    </section>
  );
}
