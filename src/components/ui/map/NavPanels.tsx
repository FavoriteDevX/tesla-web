// Sobreposições do mapa: busca de destino, card de navegação turn-by-turn, detalhes de POI
// e controles do mapa.

import { useMemo, useState } from 'react';
import { ArrowUpRight, BatteryCharging, Building2, Coffee, Compass, LocateFixed, Minus, Navigation2, Plus, Search, X, Zap } from 'lucide-react';
import { useCarStore } from '@/store/carStore';
import { useUiStore } from '@/store/uiStore';
import { computeRoute, formatDistance, formatDuration, searchPois, type Poi } from '@/sim/navigation';

function PoiIcon({ poi, size = 18 }: { poi: Poi; size?: number }) {
  if (poi.kind === 'charger') return <Zap size={size} className="text-ui-alert" />;
  if (poi.kind === 'service') return <Coffee size={size} className="text-ui-green" />;
  return <Building2 size={size} className="text-ui-muted" />;
}

function useRouteFor(poi: Poi | null) {
  const egoS = useCarStore((s) => Math.round(s.world.egoS / 50) * 50);
  const soc = useCarStore((s) => Math.round(s.battery.socPercent));
  const aux = useCarStore((s) => Math.round(s.battery.auxPowerKw * 10) / 10);
  return useMemo(() => (poi ? computeRoute(poi, egoS, soc, 75, aux) : null), [poi, egoS, soc, aux]);
}

function arrivalClock(etaS: number): string {
  const t = useCarStore.getState().environment.timeOfDayH + etaS / 3600;
  const h = Math.floor(t) % 24;
  const m = Math.floor((t % 1) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function NavSearch() {
  const open = useUiStore((s) => s.searchOpen);
  const setOpen = useUiStore((s) => s.setSearchOpen);
  const setDestination = useUiStore((s) => s.setDestination);
  const egoS = useCarStore((s) => Math.round(s.world.egoS / 500) * 500);
  const units = useCarStore((s) => s.settings.units);
  const [query, setQuery] = useState('');
  const results = useMemo(() => searchPois(query, egoS), [query, egoS]);
  return (
    <div className="pointer-events-auto w-[min(380px,calc(100%-32px))]">
      <div className="panel flex h-12 items-center gap-2 rounded-2xl px-3">
        <Search size={18} className="text-ui-muted" />
        <input
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="Navegar"
          aria-label="Buscar destino"
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ui-muted"
        />
        {open && (
          <button type="button" aria-label="Fechar busca" className="flex h-10 w-10 items-center justify-center text-ui-muted" onClick={() => { setOpen(false); setQuery(''); }}>
            <X size={18} />
          </button>
        )}
      </div>
      {open && (
        <div className="panel no-scrollbar mt-2 max-h-[52vh] overflow-y-auto rounded-2xl p-1">
          {results.length === 0 && <div className="p-4 text-sm text-ui-muted">Nenhum resultado à frente na rota.</div>}
          {results.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setDestination(p);
                setQuery('');
              }}
              className="flex min-h-14 w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-ui-surface-2"
            >
              <PoiIcon poi={p} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{p.name}</div>
                <div className="truncate text-xs text-ui-muted">{p.subtitle}</div>
              </div>
              <span className="tabular text-xs text-ui-muted">{formatDistance(p.s - egoS, units)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function NavCard() {
  const dest = useUiStore((s) => s.destination);
  const setDestination = useUiStore((s) => s.setDestination);
  const units = useCarStore((s) => s.settings.units);
  const route = useRouteFor(dest);
  if (!dest || !route) return null;
  const lowArrival = route.arrivalSocPercent < 10;
  return (
    <div className="pointer-events-auto w-[min(380px,calc(100%-32px))] overflow-hidden rounded-2xl shadow-lg">
      <div className="flex items-center gap-3 bg-ui-accent px-4 py-3 text-white">
        <ArrowUpRight size={30} strokeWidth={2.4} className={route.instructionDistanceM > 2000 ? 'rotate-[-45deg]' : ''} />
        <div className="min-w-0 flex-1">
          <div className="tabular text-2xl font-semibold leading-tight">{formatDistance(route.instructionDistanceM, units)}</div>
          <div className="truncate text-sm opacity-90">{route.instruction}</div>
        </div>
      </div>
      <div className="panel flex items-center gap-4 rounded-none border-0 px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">{dest.name}</div>
          <div className="tabular mt-0.5 flex gap-3 text-xs text-ui-muted">
            <span>{formatDuration(route.etaS)}</span>
            <span>{formatDistance(route.remainingM, units)}</span>
            <span>Chegada {arrivalClock(route.etaS)}</span>
          </div>
        </div>
        <div className={`flex items-center gap-1 text-sm font-semibold ${lowArrival ? 'text-ui-alert' : 'text-ui-text'}`} title="Bateria prevista na chegada">
          <BatteryCharging size={16} />
          {Math.max(0, Math.round(route.arrivalSocPercent))}%
        </div>
        <button type="button" aria-label="Encerrar navegação" onClick={() => setDestination(null)} className="flex h-11 w-11 items-center justify-center rounded-xl bg-ui-surface-2">
          <X size={18} />
        </button>
      </div>
    </div>
  );
}

export function PoiCard() {
  const poi = useUiStore((s) => s.selectedPoi);
  const set = useUiStore((s) => s.set);
  const setDestination = useUiStore((s) => s.setDestination);
  const units = useCarStore((s) => s.settings.units);
  const route = useRouteFor(poi);
  if (!poi || !route) return null;
  return (
    <div className="panel pointer-events-auto w-[min(340px,calc(100%-32px))] rounded-2xl p-4">
      <div className="flex items-start gap-3">
        <PoiIcon poi={poi} size={22} />
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-semibold">{poi.name}</div>
          <div className="text-xs text-ui-muted">{poi.subtitle}</div>
        </div>
        <button type="button" aria-label="Fechar" className="flex h-9 w-9 items-center justify-center text-ui-muted" onClick={() => set({ selectedPoi: null })}>
          <X size={16} />
        </button>
      </div>
      <div className="tabular mt-3 flex gap-4 text-sm">
        <span>{route.passed ? 'Ficou para trás' : formatDistance(route.remainingM, units)}</span>
        {!route.passed && <span>{formatDuration(route.etaS)}</span>}
        {!route.passed && <span className={route.arrivalSocPercent < 10 ? 'text-ui-alert' : ''}>{Math.max(0, Math.round(route.arrivalSocPercent))}% na chegada</span>}
      </div>
      {poi.kind === 'charger' && (
        <div className="mt-2 text-xs text-ui-muted">
          {Math.max(1, (poi.stalls ?? 8) - 3)} de {poi.stalls} vagas livres · pré-condicionamento automático da bateria
        </div>
      )}
      {!route.passed && (
        <button type="button" onClick={() => setDestination(poi)} className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-ui-accent text-sm font-semibold text-white">
          <Navigation2 size={16} /> Navegar
        </button>
      )}
    </div>
  );
}

export function MapControls() {
  const follow = useUiStore((s) => s.mapFollow);
  const headingUp = useUiStore((s) => s.mapHeadingUp);
  const chargers = useUiStore((s) => s.showChargers);
  const set = useUiStore((s) => s.set);
  const zoom = useUiStore((s) => s.zoomMap);
  const toggleApp = useUiStore((s) => s.toggleApp);
  const btn = 'flex h-12 w-12 items-center justify-center transition-colors active:scale-95';
  return (
    <div className="pointer-events-auto flex flex-col gap-2">
      <div className="panel flex flex-col overflow-hidden rounded-2xl">
        <button type="button" className={btn} aria-label={headingUp ? 'Norte para cima' : 'Rumo para cima'} onClick={() => set({ mapHeadingUp: !headingUp })}>
          <Compass size={20} className={headingUp ? 'text-ui-accent' : ''} />
        </button>
        <button type="button" className={btn} aria-label="Carregadores" onClick={() => { set({ showChargers: !chargers }); }} onDoubleClick={() => toggleApp('chargers')}>
          <Zap size={20} className={chargers ? 'text-ui-alert' : 'text-ui-muted'} />
        </button>
        <button type="button" className={btn} aria-label="Aproximar" onClick={() => zoom(1)}>
          <Plus size={20} />
        </button>
        <button type="button" className={btn} aria-label="Afastar" onClick={() => zoom(-1)}>
          <Minus size={20} />
        </button>
      </div>
      {!follow && (
        <button type="button" aria-label="Recentralizar" onClick={() => set({ mapFollow: true })} className="panel flex h-12 w-12 items-center justify-center rounded-2xl text-ui-accent">
          <LocateFixed size={20} />
        </button>
      )}
    </div>
  );
}
