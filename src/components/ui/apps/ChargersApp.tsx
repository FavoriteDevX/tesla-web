// App Carregadores: próximos carregadores rápidos na rota, com distância, tempo, bateria
// na chegada e vagas; navegar ou conectar quando estacionado no local.

import { Navigation2, PlugZap, Zap } from 'lucide-react';
import { useMemo } from 'react';
import { useCarStore } from '@/store/carStore';
import { useUiStore } from '@/store/uiStore';
import { computeRoute, formatDistance, formatDuration, poisInRange } from '@/sim/navigation';
import { AppWindow } from './AppWindow';

export function ChargersApp() {
  const egoS = useCarStore((s) => Math.round(s.world.egoS / 200) * 200);
  const soc = useCarStore((s) => Math.round(s.battery.socPercent));
  const aux = useCarStore((s) => Math.round(s.battery.auxPowerKw * 10) / 10);
  const units = useCarStore((s) => s.settings.units);
  const gear = useCarStore((s) => s.drive.gear);
  const cable = useCarStore((s) => s.charging.cable);
  const setDestination = useUiStore((s) => s.setDestination);
  const plug = useCarStore((s) => s.plugCharger);
  const list = useMemo(
    () => poisInRange(egoS - 300, egoS + 300_000, ['charger']).map((c) => ({ c, r: computeRoute(c, egoS, soc, 75, aux) })),
    [egoS, soc, aux],
  );
  return (
    <AppWindow title="Carregadores rápidos">
      <div className="no-scrollbar h-full overflow-y-auto p-3">
        {list.map(({ c, r }) => {
          const here = Math.abs(r.remainingM) < 300;
          return (
            <div key={c.id} className="flex min-h-16 items-center gap-4 rounded-2xl px-3 py-2 hover:bg-ui-surface-2">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ui-alert/15">
                <Zap size={20} className="text-ui-alert" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{c.name}</div>
                <div className="tabular text-xs text-ui-muted">
                  {here ? 'Você está aqui' : `${formatDistance(r.remainingM, units)} · ${formatDuration(r.etaS)}`} · {Math.max(1, (c.stalls ?? 8) - 3)}/{c.stalls} vagas livres
                </div>
              </div>
              <div className={`tabular w-16 text-right text-sm font-semibold ${r.arrivalSocPercent < 10 ? 'text-ui-alert' : ''}`}>{Math.max(0, Math.round(r.arrivalSocPercent))}%</div>
              {here && gear === 'P' && !cable ? (
                <button type="button" onClick={() => plug('supercharger')} className="flex h-11 items-center gap-2 rounded-xl bg-ui-green px-4 text-sm font-semibold text-black">
                  <PlugZap size={16} /> Conectar
                </button>
              ) : (
                <button type="button" onClick={() => setDestination(c)} disabled={r.passed} className="flex h-11 items-center gap-2 rounded-xl bg-ui-accent px-4 text-sm font-semibold text-white disabled:opacity-40">
                  <Navigation2 size={16} /> Navegar
                </button>
              )}
            </div>
          );
        })}
      </div>
    </AppWindow>
  );
}
