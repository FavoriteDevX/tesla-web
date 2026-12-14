// Virtual controls for iPad: draggable steering wheel (multi-turn, ±360°), analog pedals
// (the lower the touch, the harder the press), turn signals, Autopilot and hazards.
// Each control captures its own pointer → real multitouch (wheel + pedal at the same time).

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
    // Start from the current wheel angle (no jump).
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
    // Screen: clockwise = right (negative in the simulator convention).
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
      className="ctl relative flex h-32 w-32 items-center justify-center rounded-full"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      role="slider"
      aria-label="Steering wheel"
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
      className={`ctl relative overflow-hidden rounded-2xl border border-white/15 bg-[rgba(28,28,30,0.72)] ${isBrake ? 'h-28 w-20' : 'h-36 w-14'}`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      role="slider"
      aria-label={isBrake ? 'Brake' : 'Accelerator'}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
    >
      <div className="absolute inset-x-0 bottom-0" style={{ height: `${value * 100}%`, background: isBrake ? 'rgba(232,33,39,0.55)' : 'rgba(48,209,88,0.5)' }} />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-1 w-3/5 rounded-full bg-white/25" />
        ))}
        <span className="mt-1 text-[11px] font-semibold text-white/80">{isBrake ? 'BRAKE' : 'ACCEL'}</span>
      </div>
    </div>
  );
}

function SmallButton({ children, onClick, label, active }: { children: ReactNode; onClick: () => void; label: string; active?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`flex h-11 w-11 items-center justify-center rounded-xl text-sm font-semibold backdrop-blur-md transition-transform active:scale-95 ${active ? 'bg-ui-accent text-white' : 'panel text-ui-text'}`}
    >
      {children}
    </button>
  );
}

/**
 * Virtual driving controls (iPad): wheel on the left, pedals on the right, turn signals,
 * Autopilot (same as pulling the stalk in D) and hazards. Gears: edge selector.
 */
export function VirtualDrivingControls() {
  const car = useCarStore.getState;
  const signal = useCarStore((s) => s.lights.turnSignal);
  const hazards = useCarStore((s) => s.lights.hazards);
  const ap = useCarStore((s) => s.autopilot.mode);
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between px-3 pb-3">
      <div className="pointer-events-auto flex flex-col items-start gap-2">
        <div className="flex gap-2">
          <SmallButton label="Left turn signal" onClick={() => car().setTurnSignal('left')} active={signal === 'left'}>
            ◀
          </SmallButton>
          <SmallButton label="Right turn signal" onClick={() => car().setTurnSignal('right')} active={signal === 'right'}>
            ▶
          </SmallButton>
          <SmallButton label="Hazard lights" onClick={() => car().toggleHazards()} active={hazards}>
            <TriangleAlert size={17} className={hazards ? 'text-white' : 'text-ui-alert'} />
          </SmallButton>
        </div>
        <SteeringWheel />
      </div>
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        <div className="flex gap-2">
          <SmallButton label="Autopilot (pull stalk)" onClick={() => car().stalkDown()} active={ap !== 'off'}>
            <ChevronDown size={18} />
          </SmallButton>
          <SmallButton label="Disengage Autopilot" onClick={() => car().stalkUp()}>
            <ChevronUp size={18} />
          </SmallButton>
        </div>
        <div className="flex items-end gap-2">
          <Pedal kind="brake" />
          <Pedal kind="throttle" />
        </div>
      </div>
    </div>
  );
}
