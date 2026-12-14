// Estado e ações do "tocando agora" compartilhados pelo app Mídia e pelo mini player.

import { useMemo } from 'react';
import { useUiStore } from '@/store/uiStore';
import { STATIONS, TRACK_TITLES, coverArt } from './engine';

export function useNowPlaying() {
  const station = useUiStore((s) => s.mediaStation);
  const track = useUiStore((s) => s.mediaTrack);
  const playing = useUiStore((s) => s.mediaPlaying);
  const set = useUiStore((s) => s.set);
  const titles = TRACK_TITLES[station % STATIONS.length];
  const cover = useMemo(() => coverArt(station, track), [station, track]);
  return {
    station: STATIONS[station % STATIONS.length],
    stationIndex: station,
    track,
    title: titles[track % titles.length],
    cover,
    playing,
    toggle: () => set({ mediaPlaying: !playing }),
    next: () => set({ mediaTrack: (track + 1) % titles.length, mediaPlaying: true }),
    prev: () => set({ mediaTrack: (track - 1 + titles.length) % titles.length, mediaPlaying: true }),
    selectStation: (i: number) => set({ mediaStation: i, mediaTrack: 0, mediaPlaying: true }),
    selectTrack: (i: number) => set({ mediaTrack: i, mediaPlaying: true }),
  };
}
