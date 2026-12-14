// Navigation automation: preconditions the battery on the way to a fast charger, announces
// arrival, offers to plug in at the charger and warns when the charge cannot reach the destination.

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
        if (precondition) car.notify('NAV_precondition', 'info', 'Preconditioning battery', `Preparing for fast charging at ${dest.name}.`, 5);
      }
      if (!r.arrived && r.arrivalSocPercent < 5 && lowWarnedFor !== dest.id) {
        lowWarnedFor = dest.id;
        car.notify('NAV_low_arrival', 'warning', 'Not enough charge for the destination', `Predicted arrival with ${Math.round(r.arrivalSocPercent)}%. Add a charging stop.`, 8);
      }
      if (r.arrived && arrivedFor !== dest.id && Math.abs(car.drive.speedMps) < 25) {
        arrivedFor = dest.id;
        car.notify('NAV_arrived', 'info', 'You have arrived', dest.kind === 'charger' ? `${dest.name}: park and plug in.` : dest.name, 8);
      }
      if (r.passed) useUiStore.getState().setDestination(null);
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);
}
