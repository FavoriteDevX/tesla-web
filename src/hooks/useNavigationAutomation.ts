// Automação da navegação: pré-condiciona a bateria rumo a carregador rápido, avisa a
// chegada, oferece conectar no carregador e alerta quando a carga não alcança o destino.

import { useEffect } from 'react';
import { useCarStore } from '@/store/carStore';
import { useUiStore } from '@/store/uiStore';
import { computeRoute } from '@/sim/navigation';

export function useNavigationAutomation(): void {
  useEffect(() => {
    let arrivedFor: string | null = null;
    let lowWarnedFor: string | null = null;
    const timer = window.setInterval(() => {
      const car = useCarStore.getState();
      const dest = useUiStore.getState().destination;
      if (!dest) {
        if (car.battery.preconditioning) car.setPreconditioning(false);
        return;
      }
      const r = computeRoute(dest, car.world.egoS, car.battery.socPercent, car.battery.usableCapacityKwh, car.battery.auxPowerKw);
      const precondition = r.precondition && car.drive.gear === 'D';
      if (precondition !== car.battery.preconditioning) {
        car.setPreconditioning(precondition);
        if (precondition) car.notify('NAV_precondition', 'info', 'Pré-condicionando a bateria', `Preparando para carga rápida em ${dest.name}.`, 5);
      }
      if (!r.arrived && r.arrivalSocPercent < 5 && lowWarnedFor !== dest.id) {
        lowWarnedFor = dest.id;
        car.notify('NAV_low_arrival', 'warning', 'Carga insuficiente para o destino', `Chegada prevista com ${Math.round(r.arrivalSocPercent)}%. Adicione uma parada para carregar.`, 8);
      }
      if (r.arrived && arrivedFor !== dest.id && Math.abs(car.drive.speedMps) < 25) {
        arrivedFor = dest.id;
        car.notify('NAV_arrived', 'info', 'Você chegou', dest.kind === 'charger' ? `${dest.name}: estacione e conecte o cabo.` : dest.name, 8);
      }
      if (r.passed) useUiStore.getState().setDestination(null);
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);
}
