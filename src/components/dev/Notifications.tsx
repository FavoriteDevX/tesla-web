// Pilha de notificações efêmeras e alertas críticos ativos (topo central).

import { AlertTriangle, Info, OctagonAlert, X } from 'lucide-react';
import { useCarStore } from '@/store/carStore';
import type { AlertSeverity } from '@/types/vehicle';

const ICON: Record<AlertSeverity, typeof Info> = { info: Info, warning: AlertTriangle, critical: OctagonAlert };
const TONE: Record<AlertSeverity, string> = { info: 'text-ui-autosteer', warning: 'text-ui-amber', critical: 'text-ui-alert' };

export function Notifications() {
  const notifications = useCarStore((s) => s.notifications);
  const critical = useCarStore((s) => s.alerts.find((a) => a.severity === 'critical') ?? null);
  const dismiss = useCarStore((s) => s.dismissNotification);
  return (
    <div className="pointer-events-none absolute left-1/2 top-4 flex w-[min(460px,90vw)] -translate-x-1/2 flex-col gap-2">
      {critical && (
        <div className="toast panel pointer-events-auto flex items-center gap-3 rounded-2xl border-ui-alert/60 px-4 py-3">
          <OctagonAlert className="shrink-0 text-ui-alert" size={22} />
          <div className="min-w-0">
            <div className="text-sm font-semibold">{critical.title}</div>
            <div className="truncate text-xs text-ui-muted">{critical.message}</div>
          </div>
        </div>
      )}
      {notifications.slice(-3).map((n) => {
        const Icon = ICON[n.severity];
        return (
          <div key={n.id} className="toast panel pointer-events-auto flex items-center gap-3 rounded-2xl px-4 py-3">
            <Icon className={`shrink-0 ${TONE[n.severity]}`} size={20} />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">{n.title}</div>
              <div className="truncate text-xs text-ui-muted">{n.message}</div>
            </div>
            <button type="button" aria-label="Dispensar" className="flex h-11 w-11 shrink-0 items-center justify-center text-ui-muted" onClick={() => dismiss(n.id)}>
              <X size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
