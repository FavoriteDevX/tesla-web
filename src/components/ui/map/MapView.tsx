// Interactive map (MapLibre): follows the car (north-up or heading-up), draws the simulated
// highway, the route and the POIs; falls back to an offline style if the tiles fail.

import { useEffect, useRef } from 'react';
import { GeoJSONSource, Map as MapLibreMap, Marker, setWorkerUrl, type MapGeoJSONFeature } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useCarStore } from '@/store/carStore';
import { useUiStore } from '@/store/uiStore';
import { worldToLngLat, yawToBearingDeg } from '@/sim/geo';
import { findPoi } from '@/sim/navigation';
import { buildMapStyle } from './mapStyle';
import { poiCollection, roadLine } from './overlays';

const UPDATE_MS = 250;

// Vite pre-bundles MapLibre and breaks the worker's relative path: point to it explicitly.
setWorkerUrl(workerUrl);

function carElement(): HTMLElement {
  const el = document.createElement('div');
  el.className = 'map-car';
  el.innerHTML =
    '<svg viewBox="0 0 34 34" width="34" height="34"><circle cx="17" cy="17" r="15" fill="#3e6ae1" fill-opacity="0.18"/><path d="M17 5 26 27 17 22 8 27Z" fill="#3e8bff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>';
  return el;
}

export function MapView({ theme }: { theme: 'dark' | 'light' }) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const offline = useRef(false);
  const lastRoadS = useRef<number | null>(null);
  const lastDestId = useRef<string | null>(null);

  useEffect(() => {
    if (!container.current) return;
    const w = useCarStore.getState().world;
    const map = new MapLibreMap({
      container: container.current,
      style: buildMapStyle(theme, false),
      center: worldToLngLat(w.egoX, w.egoZ),
      zoom: 13.2,
      pitch: 0,
      attributionControl: { compact: true },
      dragRotate: true,
      pitchWithRotate: false,
      fadeDuration: 0,
    });
    mapRef.current = map;
    const marker = new Marker({ element: carElement(), rotationAlignment: 'map', pitchAlignment: 'map' }).setLngLat(worldToLngLat(w.egoX, w.egoZ)).addTo(map);

    let tileErrors = 0;
    map.on('error', (e) => {
      const src = (e as unknown as { sourceId?: string }).sourceId;
      if (src === 'basemap' && !offline.current && ++tileErrors > 3) {
        offline.current = true;
        map.setStyle(buildMapStyle(theme, true));
        lastRoadS.current = null;
      }
    });
    const stopFollow = () => useUiStore.getState().set({ mapFollow: false });
    map.on('dragstart', stopFollow);
    map.on('click', 'poi-circle', (e) => {
      const f = (e.features?.[0] as MapGeoJSONFeature | undefined)?.properties as { id?: string } | undefined;
      const poi = f?.id ? findPoi(f.id) : null;
      if (poi) useUiStore.getState().set({ selectedPoi: poi });
    });
    map.on('mouseenter', 'poi-circle', () => (map.getCanvas().style.cursor = 'pointer'));
    map.on('mouseleave', 'poi-circle', () => (map.getCanvas().style.cursor = ''));
    map.on('styledata', () => {
      lastRoadS.current = null;
      lastDestId.current = null;
    });

    const tick = () => {
      if (!map.isStyleLoaded()) return;
      const s = useCarStore.getState();
      const ui = useUiStore.getState();
      const pos = worldToLngLat(s.world.egoX, s.world.egoZ);
      const bearing = yawToBearingDeg(s.world.egoYaw);
      marker.setLngLat(pos);
      marker.setRotation(bearing);

      // Highway + POIs: recompute every 1 km travelled.
      const egoS = s.world.egoS;
      if (lastRoadS.current === null || Math.abs(egoS - lastRoadS.current) > 1000) {
        lastRoadS.current = egoS;
        (map.getSource('sim-road') as GeoJSONSource | undefined)?.setData(roadLine(egoS - 4000, egoS + 80_000));
        (map.getSource('pois') as GeoJSONSource | undefined)?.setData(poiCollection(egoS - 5000, egoS + 160_000, ui.showChargers));
        lastDestId.current = null;
      }
      const dest = ui.destination;
      const destKey = dest ? `${dest.id}:${Math.round(egoS / 200)}` : 'none';
      if (destKey !== lastDestId.current) {
        lastDestId.current = destKey;
        const src = map.getSource('route') as GeoJSONSource | undefined;
        src?.setData(dest && dest.s > egoS ? roadLine(egoS, dest.s, 80) : { type: 'Feature', geometry: { type: 'LineString', coordinates: [] }, properties: {} });
      }
      if (ui.mapFollow) {
        map.easeTo({ center: pos, bearing: ui.mapHeadingUp ? bearing : 0, duration: UPDATE_MS, easing: (t) => t });
      }
    };
    const timer = window.setInterval(tick, UPDATE_MS);
    map.on('load', tick);

    // Recenter immediately when following resumes / the heading mode changes.
    const unsub = useUiStore.subscribe((s, prev) => {
      if (s.showChargers !== prev.showChargers) lastRoadS.current = null;
      if ((s.mapFollow && !prev.mapFollow) || s.mapHeadingUp !== prev.mapHeadingUp) {
        const st = useCarStore.getState();
        map.easeTo({ center: worldToLngLat(st.world.egoX, st.world.egoZ), bearing: s.mapHeadingUp ? yawToBearingDeg(st.world.egoYaw) : 0, zoom: Math.max(map.getZoom(), 12), duration: 600 });
      }
    });
    const resize = new ResizeObserver(() => map.resize());
    resize.observe(container.current);

    return () => {
      window.clearInterval(timer);
      unsub();
      resize.disconnect();
      marker.remove();
      map.remove();
      mapRef.current = null;
    };
    // The theme is applied by the effect below (setStyle), without recreating the map.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const appliedTheme = useRef(theme);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || appliedTheme.current === theme) return;
    appliedTheme.current = theme;
    map.setStyle(buildMapStyle(theme, offline.current));
  }, [theme]);

  // Exposed for the zoom buttons.
  useEffect(() => {
    const unsub = useUiStore.subscribe((s, prev) => {
      if (s.mapZoomRequest !== prev.mapZoomRequest && mapRef.current) mapRef.current.easeTo({ zoom: mapRef.current.getZoom() + s.mapZoomRequest.delta, duration: 300 });
    });
    return unsub;
  }, []);

  // MapLibre CSS forces `position: relative` on the map container: wrap it in an absolute one.
  return (
    <div className="absolute inset-0">
      <div ref={container} className="h-full w-full" aria-label="Map" />
    </div>
  );
}
