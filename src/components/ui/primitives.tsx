// Primitivos de UI do estilo V12: alvos de toque ≥ 44 px, arrasto por Pointer Events.

import { useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-8 w-[52px] shrink-0 rounded-full transition-colors duration-200 ${checked ? 'bg-ui-accent' : 'bg-ui-surface-3'}`}
    >
      <span className={`absolute left-0 top-1 h-6 w-6 rounded-full bg-white shadow transition-transform duration-200 ${checked ? 'translate-x-[24px]' : 'translate-x-1'}`} />
    </button>
  );
}

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  size = 'md',
}: {
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (v: T) => void;
  size?: 'sm' | 'md';
}) {
  return (
    <div className="flex rounded-xl bg-ui-surface-2 p-1">
      {options.map(([v, label]) => (
        <button
          key={String(v)}
          type="button"
          onClick={() => onChange(v)}
          className={`flex-1 rounded-lg px-3 font-medium transition-colors duration-200 ${size === 'sm' ? 'min-h-9 text-xs' : 'min-h-11 text-sm'} ${
            v === value ? 'bg-ui-surface text-ui-text shadow-sm' : 'text-ui-muted'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** Slider horizontal arrastável (toque ou mouse), com marca de valor. */
export function Slider({
  value,
  min,
  max,
  step = 1,
  onChange,
  label,
  format,
  accent = '#3e6ae1',
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  label: string;
  format?: (v: number) => string;
  accent?: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const pointer = useRef<number | null>(null);
  const update = (e: ReactPointerEvent) => {
    const r = track.current?.getBoundingClientRect();
    if (!r) return;
    const t = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const raw = min + t * (max - min);
    onChange(Math.round(raw / step) * step);
  };
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="flex items-center gap-3">
      <div
        ref={track}
        role="slider"
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        className="ctl relative h-11 flex-1 cursor-pointer"
        onPointerDown={(e) => {
          pointer.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          update(e);
        }}
        onPointerMove={(e) => pointer.current === e.pointerId && update(e)}
        onPointerUp={() => (pointer.current = null)}
        onPointerCancel={() => (pointer.current = null)}
      >
        <div className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-ui-surface-3" />
        <div className="absolute left-0 top-1/2 h-2 -translate-y-1/2 rounded-full" style={{ width: `${pct}%`, background: accent }} />
        <div className="absolute top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border border-black/10 bg-white shadow" style={{ left: `${pct}%` }} />
      </div>
      {format && <span className="tabular w-16 text-right text-sm font-medium">{format(value)}</span>}
    </div>
  );
}

export function SettingRow({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-6 border-b border-ui-border py-3 last:border-b-0">
      <div className="min-w-0">
        <div className="text-[15px] font-medium">{title}</div>
        {subtitle && <div className="mt-0.5 text-xs text-ui-muted">{subtitle}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export function SettingBlock({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="border-b border-ui-border py-3 last:border-b-0">
      <div className="mb-2">
        <div className="text-[15px] font-medium">{title}</div>
        {subtitle && <div className="mt-0.5 text-xs text-ui-muted">{subtitle}</div>}
      </div>
      {children}
    </div>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h3 className="mb-1 mt-5 text-xs font-semibold uppercase tracking-[0.12em] text-ui-muted first:mt-0">{children}</h3>;
}

export function PillButton({
  children,
  onClick,
  active,
  disabled,
  tone = 'default',
  className = '',
}: {
  children: ReactNode;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  tone?: 'default' | 'primary' | 'danger';
  className?: string;
}) {
  const toneClass =
    tone === 'primary' ? 'bg-ui-accent text-white' : tone === 'danger' ? 'bg-ui-alert text-white' : active ? 'bg-ui-accent text-white' : 'bg-ui-surface-2 text-ui-text';
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium transition-[transform,opacity] duration-200 active:scale-[0.97] disabled:opacity-40 ${toneClass} ${className}`}
    >
      {children}
    </button>
  );
}

export function IconButton({ children, onClick, label, active, className = '' }: { children: ReactNode; onClick: () => void; label: string; active?: boolean; className?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors duration-200 active:scale-95 ${active ? 'bg-ui-accent text-white' : 'text-ui-text hover:bg-ui-surface-2'} ${className}`}
    >
      {children}
    </button>
  );
}
