// 3D scene palette per theme (the UI theme is applied through CSS in index.css).

import type { ThemePreference } from '@/types/vehicle';

export interface SceneTheme {
  background: string;
  fog: string;
  floor: string;
  asphalt: string;
  shoulder: string;
  terrain: string;
  laneWhite: string;
  laneYellow: string;
  barrier: string;
  clayVehicle: string;
  clayTint: string;
  autosteer: string;
  warning: string;
  hemiSky: string;
  hemiGround: string;
}

export const SCENE_THEMES: Record<'dark' | 'light', SceneTheme> = {
  dark: {
    background: '#0d0e10',
    fog: '#0d0e10',
    floor: '#16171a',
    asphalt: '#24262a',
    shoulder: '#1c1d20',
    terrain: '#111214',
    laneWhite: '#d8dade',
    laneYellow: '#d6b23a',
    barrier: '#3a3d42',
    clayVehicle: '#c9ccd1',
    clayTint: '#8e939a',
    autosteer: '#2f7bff',
    warning: '#e82127',
    hemiSky: '#cfd8e6',
    hemiGround: '#1a1b1e',
  },
  light: {
    background: '#e8e9eb',
    fog: '#e8e9eb',
    floor: '#dcdde0',
    asphalt: '#c4c6ca',
    shoulder: '#d0d2d5',
    terrain: '#dfe0e2',
    laneWhite: '#ffffff',
    laneYellow: '#e3b832',
    barrier: '#a9adb3',
    clayVehicle: '#f4f5f7',
    clayTint: '#b4b8be',
    autosteer: '#2563eb',
    warning: '#e82127',
    hemiSky: '#ffffff',
    hemiGround: '#b9bbbf',
  },
};

export function resolveTheme(pref: ThemePreference, isDark: boolean): 'dark' | 'light' {
  return pref === 'auto' ? (isDark ? 'dark' : 'light') : pref;
}
