// Sincroniza o motor de áudio com o estado da UI: play/pause, estação, faixa e volume;
// avança a faixa ao terminar.

import { useEffect } from 'react';
import { useUiStore } from '@/store/uiStore';
import { STATIONS, TRACK_LENGTH_S, TRACK_TITLES, musicEngine } from './engine';

export function useMediaSync(): void {
  useEffect(() => {
    const apply = () => {
      const s = useUiStore.getState();
      musicEngine.setVolume(s.volume, s.muted);
    };
    apply();
    const unsub = useUiStore.subscribe((s, prev) => {
      if (s.volume !== prev.volume || s.muted !== prev.muted) apply();
      const trackChanged = s.mediaStation !== prev.mediaStation || s.mediaTrack !== prev.mediaTrack;
      if (s.mediaPlaying && (!prev.mediaPlaying || trackChanged)) {
        musicEngine.play(s.mediaStation, s.mediaTrack);
        apply();
      } else if (!s.mediaPlaying && prev.mediaPlaying) {
        musicEngine.pause();
      }
    });
    const timer = window.setInterval(() => {
      const s = useUiStore.getState();
      if (s.mediaPlaying && musicEngine.position() > TRACK_LENGTH_S) {
        const count = TRACK_TITLES[s.mediaStation % STATIONS.length].length;
        s.set({ mediaTrack: (s.mediaTrack + 1) % count });
      }
    }, 1000);
    return () => {
      unsub();
      window.clearInterval(timer);
    };
  }, []);
}
