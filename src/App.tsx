// Shell de engenharia (Fases 1–2): cena 3D em tela cheia, HUD mínimo, notificações,
// Modo Serviço e controles virtuais. A UI V12 completa entra na Fase 3.

import { useEffect, useState } from 'react';
import { Keyboard } from 'lucide-react';
import { CarScene } from './components/3d/scene/CarScene';
import { VirtualDrivingControls } from './components/controls/VirtualDrivingControls';
import { DriveHud } from './components/dev/DriveHud';
import { Notifications } from './components/dev/Notifications';
import { TelemetryOverlay } from './components/dev/TelemetryOverlay';
import { applyDemoScenario } from './dev/scenarios';
import { useKeyboardControls } from './hooks/useKeyboardControls';
import { useSimulationLoop } from './hooks/useSimulationLoop';

const params = new URLSearchParams(window.location.search);
applyDemoScenario(params.get('demo'));

function KeyboardHelp() {
  const [open, setOpen] = useState(false);
  return (
    <div className="absolute bottom-4 left-1/2 -translate-x-1/2">
      {open && (
        <div className="panel mb-2 w-[360px] rounded-2xl p-4 text-xs leading-relaxed text-ui-muted">
          <b className="text-ui-text">W/↑</b> acelerar · <b className="text-ui-text">S/↓/Espaço</b> frear · <b className="text-ui-text">A/D ←/→</b> volante
          <br />
          <b className="text-ui-text">E</b> stalk baixo (D · 1× TACC · 2× Autosteer) · <b className="text-ui-text">Q</b> stalk cima (R / desengata) ·{' '}
          <b className="text-ui-text">P</b> park · <b className="text-ui-text">N</b> neutro
          <br />
          <b className="text-ui-text">Z/X</b> setas · <b className="text-ui-text">H</b> alerta · <b className="text-ui-text">L</b> faróis ·{' '}
          <b className="text-ui-text">K</b> limpador · <b className="text-ui-text">+/−</b> velocidade · <b className="text-ui-text">[ ]</b> distância
          <br />
          <b className="text-ui-text">F</b> frunk · <b className="text-ui-text">T</b> porta-malas · <b className="text-ui-text">C</b> porta de carga ·{' '}
          <b className="text-ui-text">U</b> trava
        </div>
      )}
      <button type="button" onClick={() => setOpen((o) => !o)} className="panel mx-auto flex h-11 items-center gap-2 rounded-full px-4 text-xs text-ui-muted">
        <Keyboard size={15} /> Atalhos
      </button>
    </div>
  );
}

export function App() {
  useSimulationLoop();
  useKeyboardControls();
  const [hideControls] = useState(() => params.has('nocontrols'));
  useEffect(() => {
    // Bloqueia o gesto de zoom do Safari (iPad) sobre a interface.
    const prevent = (e: Event) => e.preventDefault();
    document.addEventListener('gesturestart', prevent);
    return () => document.removeEventListener('gesturestart', prevent);
  }, []);
  return (
    <main className="relative h-full w-full overflow-hidden bg-black">
      <CarScene />
      <DriveHud />
      <Notifications />
      <TelemetryOverlay />
      {!hideControls && <VirtualDrivingControls serviceOpen={params.get('service') !== '0'} />}
      {!hideControls && <KeyboardHelp />}
    </main>
  );
}
