// Floating app window over the map (V12 card style), anchored above the dock.

import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { useUiStore } from '@/store/uiStore';

export function AppWindow({ title, children, size = 'md', actions }: { title: string; children: ReactNode; size?: 'md' | 'lg' | 'full'; actions?: ReactNode }) {
  const close = useUiStore((s) => s.openAppAt);
  // 'lg' starts below the search/navigation card so it does not cover them.
  const height = size === 'full' ? 'top-3' : size === 'lg' ? 'top-[176px]' : 'top-[38%]';
  return (
    <div className={`app-window panel pointer-events-auto absolute inset-x-3 bottom-3 ${height} flex flex-col overflow-hidden rounded-3xl shadow-2xl`} role="dialog" aria-label={title}>
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-ui-border px-5">
        <h2 className="text-[17px] font-semibold">{title}</h2>
        <div className="flex items-center gap-1">
          {actions}
          <button type="button" aria-label="Close" onClick={() => close(null)} className="flex h-11 w-11 items-center justify-center rounded-xl text-ui-muted hover:bg-ui-surface-2">
            <X size={20} />
          </button>
        </div>
      </header>
      <div className="relative min-h-0 flex-1">{children}</div>
    </div>
  );
}
