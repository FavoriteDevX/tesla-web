// Barra de status sobre o mapa: trava, Sentry, perfil, hora, temperatura externa, conectividade.

import { Lock, LockOpen, ShieldCheck, Signal, UserRound, Wifi } from 'lucide-react';
import { useCarStore } from '@/store/carStore';
import { clockString, temperature } from '../format';

export function TopBar() {
  const locked = useCarStore((s) => s.body.locked);
  const sentry = useCarStore((s) => s.body.sentryMode);
  const time = useCarStore((s) => clockString(s.environment.timeOfDayH));
  const temp = useCarStore((s) => temperature(s.environment.outsideTempC, s.settings.units));
  const toggleLock = useCarStore((s) => s.toggleLock);
  return (
    <div className="panel pointer-events-auto flex h-12 items-center gap-1 rounded-2xl px-2 text-sm font-medium">
      <button type="button" aria-label={locked ? 'Destravar' : 'Travar'} onClick={toggleLock} className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-ui-surface-2">
        {locked ? <Lock size={18} /> : <LockOpen size={18} className="text-ui-muted" />}
      </button>
      {sentry && <ShieldCheck size={18} className="mx-1 text-ui-alert" aria-label="Sentry ativo" />}
      <span className="flex items-center gap-1.5 px-2 text-ui-muted">
        <UserRound size={17} /> Motorista
      </span>
      <span className="tabular px-2">{time}</span>
      <span className="tabular px-2">{temp}</span>
      <span className="flex items-center gap-1 px-2 text-ui-muted">
        <Signal size={16} /> <Wifi size={16} />
      </span>
    </div>
  );
}
