// Teclado (laptop): WASD/setas dirigem; stalk e atalhos mapeados como no carro.
//  W/↑ acelerador · S/↓/Espaço freio · A/D ←/→ volante
//  E stalk baixo (D · 1× TACC · 2× Autosteer) · Q stalk cima (R / desengata) · P park · N neutro
//  Z/X seta esq./dir. · H pisca-alerta · L faróis · K limpadores · +/- velocidade do cruzeiro
//  [ / ] distância de seguimento · F frunk · T porta-malas · C porta de carga · U trava

import { useEffect } from 'react';
import { useCarStore } from '@/store/carStore';
import { useInputStore } from '@/store/inputStore';

const DRIVE_KEYS: Record<string, 'keyThrottle' | 'keyBrake' | 'keyLeft' | 'keyRight'> = {
  KeyW: 'keyThrottle',
  ArrowUp: 'keyThrottle',
  KeyS: 'keyBrake',
  ArrowDown: 'keyBrake',
  Space: 'keyBrake',
  KeyA: 'keyLeft',
  ArrowLeft: 'keyLeft',
  KeyD: 'keyRight',
  ArrowRight: 'keyRight',
};

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
}

export function useKeyboardControls(): void {
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      const drive = DRIVE_KEYS[e.code];
      if (drive) {
        e.preventDefault();
        useInputStore.getState().set({ [drive]: true });
        return;
      }
      if (e.repeat) return;
      const car = useCarStore.getState();
      switch (e.code) {
        case 'KeyE':
          car.stalkDown();
          break;
        case 'KeyQ':
          car.stalkUp();
          break;
        case 'KeyP':
          car.shiftGear('P');
          break;
        case 'KeyN':
          car.shiftGear('N');
          break;
        case 'KeyZ':
          car.setTurnSignal('left');
          break;
        case 'KeyX':
          car.setTurnSignal('right');
          break;
        case 'KeyH':
          car.toggleHazards();
          break;
        case 'KeyL':
          car.cycleHeadlights();
          break;
        case 'KeyK':
          car.cycleWipers();
          break;
        case 'Equal':
        case 'NumpadAdd':
          car.adjustSetSpeed(5);
          break;
        case 'Minus':
        case 'NumpadSubtract':
          car.adjustSetSpeed(-5);
          break;
        case 'BracketLeft':
          car.setFollowDistance(car.autopilot.followDistance - 1);
          break;
        case 'BracketRight':
          car.setFollowDistance(car.autopilot.followDistance + 1);
          break;
        case 'KeyF':
          car.toggleClosure('frunk');
          break;
        case 'KeyT':
          car.toggleClosure('trunk');
          break;
        case 'KeyC':
          car.toggleClosure('chargePort');
          break;
        case 'KeyU':
          car.toggleLock();
          break;
        default:
          return;
      }
      e.preventDefault();
    };
    const onUp = (e: KeyboardEvent) => {
      const drive = DRIVE_KEYS[e.code];
      if (drive) useInputStore.getState().set({ [drive]: false });
    };
    const onBlur = () => useInputStore.getState().set({ keyThrottle: false, keyBrake: false, keyLeft: false, keyRight: false });
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);
}
