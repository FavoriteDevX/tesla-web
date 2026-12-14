// Dock inferior fixo: carro (Controles), temperatura do motorista (arrastar), aquecimento
// dos bancos, apps, gaveta, temperatura do passageiro e volume (arrastar).

import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { ChevronLeft, ChevronRight, Ellipsis, Joystick, Volume1, Volume2, VolumeX } from 'lucide-react';
import { useCarStore } from '@/store/carStore';
import { useUiStore } from '@/store/uiStore';
import { APPS, type AppEntry } from './apps';
import { CLIMATE_MAX_C, CLIMATE_MIN_C } from '@/sim/climate';
import { CarTopIcon, SeatHeatIcon } from '../icons';

const STEP_PX = 22;

/** Valor ajustável por arrasto horizontal (e por toque nas setas). */
function useHorizontalDrag(onStep: (steps: number) => void) {
  const start = useRef<{ x: number; id: number; applied: number } | null>(null);
  const moved = useRef(false);
  return {
    moved,
    handlers: {
      onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
        start.current = { x: e.clientX, id: e.pointerId, applied: 0 };
        moved.current = false;
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
        const s = start.current;
        if (!s || s.id !== e.pointerId) return;
        const steps = Math.trunc((e.clientX - s.x) / STEP_PX);
        if (steps !== s.applied) {
          onStep(steps - s.applied);
          s.applied = steps;
          moved.current = true;
        }
      },
      onPointerUp: () => {
        start.current = null;
      },
      onPointerCancel: () => {
        start.current = null;
      },
    },
  };
}

function TemperatureControl({ side }: { side: 'driver' | 'passenger' }) {
  const temp = useCarStore((s) => (side === 'driver' ? s.climate.driverTempC : s.climate.passengerTempC));
  const on = useCarStore((s) => s.climate.on);
  const units = useCarStore((s) => s.settings.units);
  const setTemp = useCarStore((s) => s.setCabinTemp);
  const toggleApp = useUiStore((s) => s.toggleApp);
  const change = (steps: number) => {
    const current = side === 'driver' ? useCarStore.getState().climate.driverTempC : useCarStore.getState().climate.passengerTempC;
    setTemp(side, current + steps * 0.5);
    if (!useCarStore.getState().climate.on) useCarStore.getState().updateClimate({ on: true });
  };
  const drag = useHorizontalDrag(change);
  const label = !on ? 'Desl.' : temp <= CLIMATE_MIN_C ? 'LO' : temp >= CLIMATE_MAX_C ? 'HI' : units === 'imperial' ? `${Math.round((temp * 9) / 5 + 32)}°` : `${temp.toFixed(1)}°`;
  return (
    <div className="flex items-center">
      <button type="button" aria-label="Diminuir temperatura" onClick={() => change(-1)} className="flex h-12 w-9 items-center justify-center text-ui-muted active:scale-90">
        <ChevronLeft size={22} />
      </button>
      <button
        type="button"
        {...drag.handlers}
        onClick={() => !drag.moved.current && toggleApp('climate')}
        className="ctl tabular flex h-12 min-w-16 items-center justify-center rounded-xl text-[22px] font-medium"
        aria-label={`Temperatura ${side === 'driver' ? 'do motorista' : 'do passageiro'}: ${label}. Arraste para ajustar.`}
      >
        {label}
      </button>
      <button type="button" aria-label="Aumentar temperatura" onClick={() => change(1)} className="flex h-12 w-9 items-center justify-center text-ui-muted active:scale-90">
        <ChevronRight size={22} />
      </button>
    </div>
  );
}

function SeatHeaterButton({ seat }: { seat: 'driver' | 'passenger' }) {
  const level = useCarStore((s) => s.climate.seatHeaters[seat]);
  const update = useCarStore((s) => s.updateClimate);
  const cycle = () => {
    const c = useCarStore.getState().climate;
    // Ciclo como no carro: desligado → 3 → 2 → 1 → desligado.
    const next = c.seatHeaters[seat] === 0 ? 3 : c.seatHeaters[seat] - 1;
    update({ seatHeaters: { ...c.seatHeaters, [seat]: next } });
  };
  return (
    <button type="button" onClick={cycle} aria-label={`Aquecimento do banco ${seat === 'driver' ? 'do motorista' : 'do passageiro'}: nível ${level}`} className="flex h-12 w-12 items-center justify-center rounded-xl hover:bg-ui-surface-2 active:scale-95">
      <SeatHeatIcon size={26} level={level} className={level > 0 ? 'text-ui-text' : 'text-ui-muted'} />
    </button>
  );
}

function VolumeControl() {
  const volume = useUiStore((s) => s.volume);
  const muted = useUiStore((s) => s.muted);
  const set = useUiStore((s) => s.set);
  const setVolume = useUiStore((s) => s.setVolume);
  const [showBar, setShowBar] = useState(false);
  const hide = useRef<number | null>(null);
  const change = (steps: number) => {
    setVolume(useUiStore.getState().volume + steps * 0.5);
    setShowBar(true);
    if (hide.current) window.clearTimeout(hide.current);
    hide.current = window.setTimeout(() => setShowBar(false), 1500);
  };
  const drag = useHorizontalDrag(change);
  const Icon = muted || volume === 0 ? VolumeX : volume < 5 ? Volume1 : Volume2;
  return (
    <div className="relative flex items-center">
      {showBar && (
        <div className="panel absolute bottom-16 right-0 flex w-56 items-center gap-3 rounded-2xl px-4 py-3">
          <Icon size={18} />
          <div className="relative h-2 flex-1 rounded-full bg-ui-surface-3">
            <div className="absolute inset-y-0 left-0 rounded-full bg-ui-text" style={{ width: `${(volume / 11) * 100}%` }} />
          </div>
          <span className="tabular w-8 text-right text-sm">{volume}</span>
        </div>
      )}
      <button type="button" aria-label="Diminuir volume" onClick={() => change(-1)} className="flex h-12 w-9 items-center justify-center text-ui-muted active:scale-90">
        <ChevronLeft size={22} />
      </button>
      <button
        type="button"
        {...drag.handlers}
        onClick={() => !drag.moved.current && set({ muted: !muted })}
        className="ctl flex h-12 w-12 items-center justify-center rounded-xl"
        aria-label={`Volume ${volume}${muted ? ' (mudo)' : ''}. Toque para silenciar, arraste para ajustar.`}
      >
        <Icon size={24} />
      </button>
      <button type="button" aria-label="Aumentar volume" onClick={() => change(1)} className="flex h-12 w-9 items-center justify-center text-ui-muted active:scale-90">
        <ChevronRight size={22} />
      </button>
    </div>
  );
}

function AppButton({ app }: { app: AppEntry }) {
  const open = useUiStore((s) => s.openApp === app.id);
  const toggle = useUiStore((s) => s.toggleApp);
  return (
    <button
      type="button"
      onClick={() => toggle(app.id)}
      aria-label={app.label}
      title={app.label}
      className={`flex h-12 w-12 items-center justify-center rounded-xl transition-colors active:scale-95 ${open ? 'bg-ui-surface-2' : 'hover:bg-ui-surface-2'}`}
    >
      {app.icon}
    </button>
  );
}

function AppDrawer() {
  const open = useUiStore((s) => s.drawerOpen);
  const setDrawer = useUiStore((s) => s.setDrawer);
  const toggle = useUiStore((s) => s.toggleApp);
  const controls = useUiStore((s) => s.showVirtualControls);
  const set = useUiStore((s) => s.set);
  if (!open) return null;
  return (
    <>
      <button type="button" aria-label="Fechar gaveta" className="fixed inset-0 z-30 cursor-default" onClick={() => setDrawer(false)} />
      <div className="app-window panel absolute bottom-[84px] left-1/2 z-40 w-[min(520px,92vw)] -translate-x-1/2 rounded-3xl p-4">
        <div className="grid grid-cols-4 gap-2">
          {APPS.map((a) => (
            <button key={a.id} type="button" onClick={() => toggle(a.id)} className="flex flex-col items-center gap-2 rounded-2xl py-3 hover:bg-ui-surface-2">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ui-surface-2">{a.icon}</span>
              <span className="text-xs">{a.label}</span>
            </button>
          ))}
          <button type="button" onClick={() => { set({ showVirtualControls: !controls }); setDrawer(false); }} className="flex flex-col items-center gap-2 rounded-2xl py-3 hover:bg-ui-surface-2">
            <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${controls ? 'bg-ui-accent text-white' : 'bg-ui-surface-2'}`}>
              <Joystick size={24} />
            </span>
            <span className="text-xs">Volante virtual</span>
          </button>
        </div>
      </div>
    </>
  );
}

export function Dock() {
  const drawer = useUiStore((s) => s.drawerOpen);
  const setDrawer = useUiStore((s) => s.setDrawer);
  const setTab = useUiStore((s) => s.setSettingsTab);
  return (
    <footer className="relative z-20 flex h-[76px] shrink-0 items-center justify-between border-t border-ui-border bg-ui-bg px-3" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="flex items-center gap-1">
        <button type="button" aria-label="Controles do veículo" onClick={() => setTab('controls')} className="flex h-12 w-14 items-center justify-center rounded-xl hover:bg-ui-surface-2">
          <CarTopIcon size={28} />
        </button>
        <TemperatureControl side="driver" />
        <SeatHeaterButton seat="driver" />
      </div>
      <nav className="flex items-center gap-1" aria-label="Apps">
        {APPS.slice(0, 5).map((a) => (
          <AppButton key={a.id} app={a} />
        ))}
        <button type="button" aria-label="Todos os apps" onClick={() => setDrawer(!drawer)} className={`flex h-12 w-12 items-center justify-center rounded-xl ${drawer ? 'bg-ui-surface-2' : 'hover:bg-ui-surface-2'}`}>
          <Ellipsis size={24} />
        </button>
      </nav>
      <div className="flex items-center gap-1">
        <SeatHeaterButton seat="passenger" />
        <TemperatureControl side="passenger" />
        <VolumeControl />
      </div>
      <AppDrawer />
    </footer>
  );
}
