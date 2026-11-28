// Botões flutuantes ancorados no carro (modo P): frunk, porta-malas, trava e porta de carga.

import { Html } from '@react-three/drei';
import { Lock, LockOpen, Zap } from 'lucide-react';
import type { ReactNode, RefObject } from 'react';
import { useCarStore } from '@/store/carStore';
import { uToZ } from '../car/bodyGeometry';

function HotspotButton({ children, onClick, active, label }: { children: ReactNode; onClick: () => void; active?: boolean; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`hotspot ${active ? 'hotspot-active' : ''}`}
    >
      {children}
    </button>
  );
}

/**
 * `portal`: contêiner DOM estável. Sem ele, o <Html> do drei troca de alvo quando os eventos
 * do Canvas conectam e recria as raízes React durante o render (botões somem).
 */
export function ParkedHotspots({ portal }: { portal: RefObject<HTMLElement> }) {
  const frunk = useCarStore((s) => s.body.closures.frunk.open);
  const trunk = useCarStore((s) => s.body.closures.trunk.open);
  const port = useCarStore((s) => s.body.closures.chargePort.open);
  const locked = useCarStore((s) => s.body.locked);
  const cable = useCarStore((s) => s.charging.cable);
  const a = useCarStore.getState;
  return (
    <group name="hotspots">
      <Html position={[0, 1.0, uToZ(0.85)]} center zIndexRange={[20, 0]} portal={portal}>
        <HotspotButton label="Frunk" active={frunk} onClick={() => a().toggleClosure('frunk')}>
          <span className="hotspot-small">{frunk ? 'Fechar' : 'Abrir'}</span>
          <span className="hotspot-title">Frunk</span>
        </HotspotButton>
      </Html>
      <Html position={[0, 1.22, uToZ(4.35)]} center zIndexRange={[20, 0]} portal={portal}>
        <HotspotButton label="Porta-malas" active={trunk} onClick={() => a().toggleClosure('trunk')}>
          <span className="hotspot-small">{trunk ? 'Fechar' : 'Abrir'}</span>
          <span className="hotspot-title">Porta-malas</span>
        </HotspotButton>
      </Html>
      <Html position={[0, 1.75, uToZ(2.75)]} center zIndexRange={[20, 0]} portal={portal}>
        <HotspotButton label={locked ? 'Destravar' : 'Travar'} active={!locked} onClick={() => a().toggleLock()}>
          {locked ? <Lock size={22} strokeWidth={2} /> : <LockOpen size={22} strokeWidth={2} />}
        </HotspotButton>
      </Html>
      <Html position={[-1.08, 0.95, uToZ(4.3)]} center zIndexRange={[20, 0]} portal={portal}>
        <HotspotButton
          label="Porta de carregamento"
          active={port}
          onClick={() => (cable ? a().unplugCharger() : a().toggleClosure('chargePort'))}
        >
          <Zap size={22} strokeWidth={2} />
        </HotspotButton>
      </Html>
    </group>
  );
}
