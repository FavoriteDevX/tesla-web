// Ícones de indicadores (telltales) desenhados para o projeto — traço simples, 24×24.

import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { size?: number };
const base = (size = 22) => ({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const });

export function LowBeamIcon({ size, ...p }: P) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M12 6c4 0 7 2.7 7 6s-3 6-7 6c-1 0-1.6-.6-1.6-1.6V7.6C10.4 6.6 11 6 12 6Z" />
      <path d="M7.5 8.5 3 10M7.5 12 3 13.5M7.5 15.5 3 17" />
    </svg>
  );
}

export function HighBeamIcon({ size, ...p }: P) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M13 6c4 0 7 2.7 7 6s-3 6-7 6c-1 0-1.6-.6-1.6-1.6V7.6C11.4 6.6 12 6 13 6Z" />
      <path d="M8.5 8H3M8.5 12H3M8.5 16H3" />
    </svg>
  );
}

export function FogIcon({ size, ...p }: P) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M13 6c4 0 7 2.7 7 6s-3 6-7 6c-1 0-1.6-.6-1.6-1.6V7.6C11.4 6.6 12 6 13 6Z" />
      <path d="M8.5 8 3 9.5M8.5 12 3 13.5M8.5 16 3 17.5M6 7v12" />
    </svg>
  );
}

export function TpmsIcon({ size, ...p }: P) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M6 7c-1.4 1.6-2 3.2-2 5.2 0 2.3 1 4.3 2.6 5.8h10.8c1.6-1.5 2.6-3.5 2.6-5.8 0-2-.6-3.6-2-5.2" />
      <path d="M12 7.5v5M12 15.5v.5" />
    </svg>
  );
}

export function SeatbeltIcon({ size, ...p }: P) {
  return (
    <svg {...base(size)} {...p}>
      <circle cx="12" cy="4.6" r="2" />
      <path d="M8 21v-6.5C8 11 9.6 8.5 12 8.5s4 2.5 4 6V21M9 9.5l7 9" />
    </svg>
  );
}

export function SteeringWheelIcon({ size, ...p }: P) {
  return (
    <svg {...base(size)} {...p}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="2.2" />
      <path d="M3.5 10.5h6.3M14.2 10.5h6.3M12 14.2V21" />
    </svg>
  );
}

export function HoldIcon({ size, ...p }: P) {
  return (
    <svg {...base(size)} {...p}>
      <circle cx="12" cy="12" r="9" />
      <path d="M9 8v8M15 8v8M9 12h6" />
    </svg>
  );
}

export function RegenLimitIcon({ size, ...p }: P) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M4 12h3M9 12h2M13 12h2M17 12h3" />
      <path d="M12 4v4M12 16v4M7 7l2 2M15 15l2 2M17 7l-2 2M7 17l2-2" />
    </svg>
  );
}

export function SeatHeatIcon({ size, level = 0, ...p }: P & { level?: number }) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M7 3v9a3 3 0 0 0 3 3h7" />
      <path d="M7 15v3h10" />
      {level >= 1 && <path d="M12 2.5c-.8 1-.8 2 0 3s.8 2 0 3" stroke="#ff6a3d" />}
      {level >= 2 && <path d="M15 2.5c-.8 1-.8 2 0 3s.8 2 0 3" stroke="#ff6a3d" />}
      {level >= 3 && <path d="M18 2.5c-.8 1-.8 2 0 3s.8 2 0 3" stroke="#ff6a3d" />}
    </svg>
  );
}

export function CarTopIcon({ size, ...p }: P) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M8 3.5h8a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z" />
      <path d="M7.5 8.5h9M7.5 15h9" />
    </svg>
  );
}
