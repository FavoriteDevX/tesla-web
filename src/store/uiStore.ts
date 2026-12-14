// V12 interface state (not car physics): open app, navigation, map, media,
// volume, brightness, software update. Partial persistence.

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { SOFTWARE_INFO } from '@/config/software';
import type { Poi } from '@/sim/navigation';

export type AppId = 'camera' | 'media' | 'browser' | 'arcade' | 'energy' | 'settings' | 'climate' | 'chargers';
export type SettingsTab = 'controls' | 'pedals' | 'charging' | 'autopilot' | 'display' | 'safety' | 'trips' | 'software' | 'service';
export type CameraView = 'front' | 'rear' | 'left' | 'right';
export type UpdateStatus = 'idle' | 'checking' | 'upToDate' | 'available' | 'downloading' | 'ready' | 'installing';

export const AVAILABLE_UPDATE = '2026.50.2';
export const RELEASE_NOTES: Record<string, string[]> = {
  [SOFTWARE_INFO.version]: [
    'Driving visualization with the planned Autosteer trajectory.',
    'Automatic battery preconditioning when navigating to a fast charger.',
    'Cabin overheat protection with a no-A/C mode.',
  ],
  [AVAILABLE_UPDATE]: [
    'Smoother automatic lane changes at high speed.',
    'Arrival estimates account for the speed limits along the route.',
    'New heading-up map mode.',
  ],
};

interface UiState {
  openApp: AppId | null;
  drawerOpen: boolean;
  settingsTab: SettingsTab;
  destination: Poi | null;
  selectedPoi: Poi | null;
  searchOpen: boolean;
  /** Zoom request (the id changes on every click). */
  mapZoomRequest: { id: number; delta: number };
  mapHeadingUp: boolean;
  mapFollow: boolean;
  showChargers: boolean;
  volume: number;
  muted: boolean;
  brightness: number;
  showVirtualControls: boolean;
  /** Show the battery as range instead of percentage. */
  batteryAsRange: boolean;
  cameraView: CameraView;
  mediaPlaying: boolean;
  mediaStation: number;
  mediaTrack: number;
  arcadeHighScore: number;
  softwareVersion: string;
  updateStatus: UpdateStatus;
  updateProgress: number;
}

interface UiActions {
  toggleApp: (app: AppId) => void;
  openAppAt: (app: AppId | null) => void;
  setDrawer: (open: boolean) => void;
  setSettingsTab: (tab: SettingsTab) => void;
  setDestination: (poi: Poi | null) => void;
  setSearchOpen: (open: boolean) => void;
  set: (patch: Partial<UiState>) => void;
  setVolume: (v: number) => void;
  zoomMap: (delta: number) => void;
}

const isTouch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

export const useUiStore = create<UiState & UiActions>()(
  persist(
    (set) => ({
      openApp: null,
      drawerOpen: false,
      settingsTab: 'controls',
      destination: null,
      selectedPoi: null,
      searchOpen: false,
      mapZoomRequest: { id: 0, delta: 0 },
      mapHeadingUp: false,
      mapFollow: true,
      showChargers: true,
      volume: 6,
      muted: false,
      brightness: 100,
      showVirtualControls: Boolean(isTouch),
      batteryAsRange: false,
      cameraView: 'rear',
      mediaPlaying: false,
      mediaStation: 0,
      mediaTrack: 0,
      arcadeHighScore: 0,
      softwareVersion: SOFTWARE_INFO.version,
      updateStatus: 'idle',
      updateProgress: 0,
      toggleApp: (app) => set((s) => ({ openApp: s.openApp === app ? null : app, drawerOpen: false })),
      openAppAt: (app) => set({ openApp: app, drawerOpen: false }),
      setDrawer: (open) => set({ drawerOpen: open }),
      setSettingsTab: (tab) => set({ settingsTab: tab, openApp: 'settings', drawerOpen: false }),
      setDestination: (poi) => set({ destination: poi, searchOpen: false, selectedPoi: null, mapFollow: true }),
      zoomMap: (delta) => set((s) => ({ mapZoomRequest: { id: s.mapZoomRequest.id + 1, delta } })),
      setSearchOpen: (open) => set({ searchOpen: open }),
      set: (patch) => set(patch),
      setVolume: (v) => set({ volume: Math.max(0, Math.min(11, Math.round(v * 2) / 2)), muted: false }),
    }),
    {
      name: 'ev-cockpit-ui',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        destination: s.destination,
        mapHeadingUp: s.mapHeadingUp,
        showChargers: s.showChargers,
        volume: s.volume,
        brightness: s.brightness,
        showVirtualControls: s.showVirtualControls,
        batteryAsRange: s.batteryAsRange,
        cameraView: s.cameraView,
        mediaStation: s.mediaStation,
        arcadeHighScore: s.arcadeHighScore,
        softwareVersion: s.softwareVersion,
      }),
    },
  ),
);
