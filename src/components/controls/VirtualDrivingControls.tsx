// Controles virtuais para iPad: volante arrastável (multi-volta, ±360°), pedais analógicos
// (quanto mais abaixo o toque, mais força), stalk (R/D/P/N), setas e pisca-alerta.
// Cada controle captura o próprio ponteiro → multitouch real (volante + pedal ao mesmo tempo).

import { useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, TriangleAlert } from 'lucide-react';
import { useCarStore } from '@/store/carStore';
import { useInputStore } from '@/store/inputStore';

const MAX_WHEEL_DEG = 360;

function SteeringWheel() {
  const center = useRef({ x: 0, y: 0 });
  const lastAngle = useRef(0);
  const accumulated = useRef(0);
  const pointer = useRef<number | null>(null);
  const [display, setDisplay] = useState(0);
  const angleOf = (e: ReactPointerEvent) => Math.atan2(e.clientY - center.current.y, e.clientX - center.current.x);

  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    center.current = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    pointer.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    lastAngle.current = angleOf(e);
    // Começa do ângulo atual do volante (sem salto).
    accumulated.current = useCarStore.getState().drive.steeringWheelDeg * -1;
    useInputStore.getState().set({ touchSteer: -accumulated.current / MAX_WHEEL_DEG });
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointer.current !== e.pointerId) return;
    const a = angleOf(e);
    let delta = a - lastAngle.current;
    if (delta > Math.PI) delta -= 2 * Math.PI;
    if (delta < -Math.PI) delta += 2 * Math.PI;
    lastAngle.current = a;
    accumulated.current = Math.max(-MAX_WHEEL_DEG, Math.min(MAX_WHEEL_DEG, accumulated.current + (delta * 180) / Math.PI));
    setDisplay(accumulated.current);
    // Tela: horário = direita (negativo na convenção do simulador).
    useInputStore.getState().set({ touchSteer: -accumulated.current / MAX_WHEEL_DEG });
  };
  const up = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointer.current !== e.pointerId) return;
    pointer.current = null;
    useInputStore.getState().set({ touchSteer: null });
    setDisplay(0);
  };

  return (
    <div
      className="ctl relative flex h-36 w-36 items-center justify-center rounded-full"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      role="slider"
      aria-label="Volante"
      aria-valuemin={-MAX_WHEEL_DEG}
      aria-valuemax={MAX_WHEEL_DEG}
      aria-valuenow={Math.round(display)}
    >
      <svg viewBox="0 0 120 120" className="h-full w-full" style={{ transform: `rotate(${display}deg)` }}>
        <circle cx="60" cy="60" r="52" fill="rgba(28,28,30,0.72)" stroke="rgba(255,255,255,0.75)" strokeWidth="9" />
        <circle cx="60" cy="60" r="15" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.6)" strokeWidth="3" />
        <path d="M12 56 H45 M75 56 H108 M60 75 V110" stroke="rgba(255,255,255,0.75)" strokeWidth="7" strokeLinecap="round" />
        <rect x="56" y="5" width="8" height="10" rx="2" fill="#2f7bff" />
      </svg>
    </div>
  );
}

function Pedal({ kind }: { kind: 'throttle' | 'brake' }) {
  const [value, setValue] = useState(0);
  const pointer = useRef<number | null>(null);
  const key = kind === 'throttle' ? 'touchThrottle' : 'touchBrake';
  const update = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const v = Math.max(0.15, Math.min(1, (e.clientY - r.top) / r.height));
    setValue(v);
    useInputStore.getState().set({ [key]: v });
  };
  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointer.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    update(e);
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointer.current === e.pointerId) update(e);
  };
  const up = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointer.current !== e.pointerId) return;
    pointer.current = null;
    setValue(0);
    useInputStore.getState().set({ [key]: 0 });
  };
  const isBrake = kind === 'brake';
  return (
    <div
      className={`ctl relative overflow-hidden rounded-2xl border border-white/15 bg-[rgba(28,28,30,0.72)] ${isBrake ? 'h-32 w-24' : 'h-40 w-16'}`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      role="slider"
      aria-label={isBrake ? 'Freio' : 'Acelerador'}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
    >
      <div className="absolute inset-x-0 bottom-0" style={{ height: `${value * 100}%`, background: isBrake ? 'rgba(232,33,39,0.55)' : 'rgba(48,209,88,0.5)' }} />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-1 w-3/5 rounded-full bg-white/25" />
        ))}
        <span className="mt-1 text-[11px] font-semibold text-white/80">{isBrake ? 'FREIO' : 'ACEL.'}</span>
      </div>
    </div>
  );
}

function StalkButton({ children, onClick, label, active }: { children: ReactNode; onClick: () => void; label: string; active?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`flex h-12 min-w-12 items-center justify-center rounded-xl border border-white/12 px-3 text-sm font-semibold backdrop-blur-md transition-transform active:scale-95 ${active ? 'bg-ui-accent text-white' : 'bg-[rgba(28,28,30,0.72)] text-ui-text'}`}
    >
      {children}
    </button>
  );
}

export function VirtualDrivingControls({ serviceOpen = true }: { serviceOpen?: boolean }) {
  const car = useCarStore.getState;
  const signal = useCarStore((s) => s.lights.turnSignal);
  const hazards = useCarStore((s) => s.lights.hazards);
  const gear = useCarStore((s) => s.drive.gear);
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between px-4 pb-4" style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}>
      <div className="pointer-events-auto flex items-end gap-3">
        <SteeringWheel />
        <div className="grid grid-cols-2 gap-2">
          <StalkButton label="Stalk para cima (Ré / desengatar)" onClick={() => car().stalkUp()} active={gear === 'R'}>
            <ChevronUp size={18} /> R
          </StalkButton>
          <StalkButton label="Stalk para baixo (Drive / Autopilot)" onClick={() => car().stalkDown()} active={gear === 'D'}>
            <ChevronDown size={18} /> D
          </StalkButton>
          <StalkButton label="Park" onClick={() => car().shiftGear('P')} active={gear === 'P'}>
            P
          </StalkButton>
          <StalkButton label="Neutro" onClick={() => car().shiftGear('N')} active={gear === 'N'}>
            N
          </StalkButton>
          <StalkButton label="Seta esquerda" onClick={() => car().setTurnSignal('left')} active={signal === 'left'}>
            ◀
          </StalkButton>
          <StalkButton label="Seta direita" onClick={() => car().setTurnSignal('right')} active={signal === 'right'}>
            ▶
          </StalkButton>
        </div>
        <StalkButton label="Pisca-alerta" onClick={() => car().toggleHazards()} active={hazards}>
          <TriangleAlert size={18} className={hazards ? 'text-white' : 'text-ui-alert'} />
        </StalkButton>
      </div>
      <div className="pointer-events-auto flex items-end gap-3" style={{ marginRight: serviceOpen ? 316 : 0 }}>
        <Pedal kind="brake" />
        <Pedal kind="throttle" />
      </div>
    </div>
  );
}
