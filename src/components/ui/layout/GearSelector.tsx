// Seletor de marchas na borda esquerda (estilo V12 sem alavanca): arraste para cima = D,
// para baixo = R, toque em P; segurar o centro por 1 s = N. As regras (freio, velocidade)
// continuam no motor de simulação.

import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useCarStore } from '@/store/carStore';
import { CarTopIcon } from '../icons';

const THRESHOLD_PX = 42;

export function GearSelector() {
  const gear = useCarStore((s) => s.drive.gear);
  const [offset, setOffset] = useState(0);
  const start = useRef<{ y: number; id: number; t: number } | null>(null);
  const holdTimer = useRef<number | null>(null);

  const clearHold = () => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };
  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    start.current = { y: e.clientY, id: e.pointerId, t: performance.now() };
    e.currentTarget.setPointerCapture(e.pointerId);
    holdTimer.current = window.setTimeout(() => {
      useCarStore.getState().shiftGear('N');
      start.current = null;
      setOffset(0);
    }, 1000);
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!start.current || start.current.id !== e.pointerId) return;
    const dy = e.clientY - start.current.y;
    if (Math.abs(dy) > 6) clearHold();
    setOffset(Math.max(-70, Math.min(70, dy)));
  };
  const up = (e: ReactPointerEvent<HTMLDivElement>) => {
    clearHold();
    if (!start.current || start.current.id !== e.pointerId) return;
    const dy = e.clientY - start.current.y;
    start.current = null;
    setOffset(0);
    if (dy < -THRESHOLD_PX) useCarStore.getState().shiftGear('D');
    else if (dy > THRESHOLD_PX) useCarStore.getState().shiftGear('R');
  };

  return (
    <div className="pointer-events-auto absolute left-2 top-1/2 flex -translate-y-1/2 flex-col items-center gap-2">
      <span className={`text-sm font-semibold ${gear === 'D' ? 'text-ui-text' : 'text-ui-muted/60'}`}>D</span>
      <div
        className="ctl panel relative flex h-44 w-14 cursor-grab flex-col items-center justify-between rounded-2xl py-2"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        role="slider"
        aria-label="Seletor de marchas: arraste para cima para D, para baixo para R, segure para N"
        aria-valuetext={gear}
      >
        <ChevronUp size={16} className="text-ui-muted" />
        <div
          className="flex h-14 w-11 items-center justify-center rounded-xl bg-ui-surface-2 transition-transform duration-150"
          style={{ transform: `translateY(${offset}px)` }}
        >
          <CarTopIcon size={24} />
        </div>
        <ChevronDown size={16} className="text-ui-muted" />
      </div>
      <span className={`text-sm font-semibold ${gear === 'R' ? 'text-ui-text' : 'text-ui-muted/60'}`}>R</span>
      <button
        type="button"
        onClick={() => useCarStore.getState().shiftGear('P')}
        className={`mt-1 flex h-11 w-11 items-center justify-center rounded-full text-sm font-bold ${gear === 'P' ? 'bg-ui-accent text-white' : 'panel text-ui-text'}`}
        aria-label="Park"
      >
        P
      </button>
    </div>
  );
}
