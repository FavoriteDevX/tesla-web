// Alertas no painel esquerdo: alerta crítico ativo + notificações efêmeras.

import { AlertTriangle, Info, OctagonAlert, X } from 'lucide-react';
import { useCarStore } from '@/store/carStore';
import type { AlertSeverity } from '@/types/vehicle';

const ICON: Record<AlertSeverity, typeof Info> = { info: Info, warning: AlertTriangle, critical: OctagonAlert };
const TONE: Record<AlertSeverity, string> = { info: 'text-ui-autosteer', warning: 'text-ui-amber', critical: 'text-ui-alert' };

export function AlertStack({ className = '' }: { className?: string }) {
  const notifications = useCarStore((s) => s.notifications);
  const topAlert = useCarStore((s) => s.alerts.find((a) => a.severity !== 'info') ?? null);
  const dismiss = useCarStore((s) => s.dismissNotification);
  return (
    <div className={`pointer-events-none flex flex-col gap-2 ${className}`}>
      {topAlert && (
        <div className={`toast panel pointer-events-auto flex items-center gap-3 rounded-2xl px-4 py-3 ${topAlert.severity === 'critical' ? 'border-ui-alert/70' : ''}`}>
          {(() => {
            const Icon = ICON[topAlert.severity];
            return <Icon className={`shrink-0 ${TONE[topAlert.severity]}`} size={22} />;
          })()}
          <div className="min-w-0">
            <div className="text-sm font-semibold">{topAlert.title}</div>
            <div className="truncate text-xs text-ui-muted">{topAlert.message}</div>
          </div>
        </div>
      )}
      {notifications.slice(-2).map((n) => {
        const Icon = ICON[n.severity];
        return (
          <div key={n.id} className="toast panel pointer-events-auto flex items-center gap-3 rounded-2xl py-2 pl-4 pr-1">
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
