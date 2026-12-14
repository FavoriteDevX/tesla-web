// Estilo de mapa próprio (escuro/claro) sobre tiles vetoriais OpenFreeMap (esquema
// OpenMapTiles) + camadas do simulador (rodovia simulada, rota, POIs). Se os tiles não
// carregarem, `offline` = true monta só o fundo e as camadas do simulador.

import type { StyleSpecification, LayerSpecification } from 'maplibre-gl';

export const BASEMAP_URL = 'https://tiles.openfreemap.org/planet';
export const GLYPHS_URL = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
const FONT = ['Noto Sans Regular'];
const FONT_BOLD = ['Noto Sans Bold'];

interface Palette {
  background: string;
  water: string;
  park: string;
  landuse: string;
  building: string;
  minor: string;
  major: string;
  motorway: string;
  casing: string;
  label: string;
  labelHalo: string;
  simRoad: string;
  simRoadCasing: string;
  route: string;
  routeCasing: string;
}

export const MAP_PALETTES: Record<'dark' | 'light', Palette> = {
  dark: {
    background: '#1b1c1f',
    water: '#0f1a2b',
    park: '#1d2620',
    landuse: '#202125',
    building: '#26272b',
    minor: '#2f3136',
    major: '#3d4047',
    motorway: '#4a4e57',
    casing: '#141518',
    label: '#a4a8b0',
    labelHalo: '#1b1c1f',
    simRoad: '#6d727c',
    simRoadCasing: '#101114',
    route: '#3e8bff',
    routeCasing: '#173a7a',
  },
  light: {
    background: '#eef0f2',
    water: '#b9d3ee',
    park: '#d7e9d3',
    landuse: '#e6e8ea',
    building: '#dcdde0',
    minor: '#ffffff',
    major: '#ffffff',
    motorway: '#f7d68b',
    casing: '#cfd2d6',
    label: '#4a4e55',
    labelHalo: '#ffffff',
    simRoad: '#ffffff',
    simRoadCasing: '#b6bac0',
    route: '#2f6fe0',
    routeCasing: '#1d4fa8',
  },
};

const emptyLine = { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [] as number[][] }, properties: {} };
const emptyCollection = { type: 'FeatureCollection' as const, features: [] };

function basemapLayers(p: Palette): LayerSpecification[] {
  const road = (id: string, classes: string[], color: string, widths: [number, number, number, number]): LayerSpecification => ({
    id,
    type: 'line',
    source: 'basemap',
    'source-layer': 'transportation',
    filter: ['in', ['get', 'class'], ['literal', classes]],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': color, 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], widths[0], widths[1], widths[2], widths[3]] },
  });
  return [
    { id: 'landuse', type: 'fill', source: 'basemap', 'source-layer': 'landuse', paint: { 'fill-color': p.landuse } },
    { id: 'park', type: 'fill', source: 'basemap', 'source-layer': 'park', paint: { 'fill-color': p.park, 'fill-opacity': 0.8 } },
    { id: 'landcover-wood', type: 'fill', source: 'basemap', 'source-layer': 'landcover', filter: ['in', ['get', 'class'], ['literal', ['wood', 'grass']]], paint: { 'fill-color': p.park, 'fill-opacity': 0.5 } },
    { id: 'water', type: 'fill', source: 'basemap', 'source-layer': 'water', paint: { 'fill-color': p.water } },
    { id: 'waterway', type: 'line', source: 'basemap', 'source-layer': 'waterway', paint: { 'line-color': p.water, 'line-width': 1.2 } },
    { id: 'building', type: 'fill', source: 'basemap', 'source-layer': 'building', minzoom: 14, paint: { 'fill-color': p.building } },
    road('road-minor', ['minor', 'service', 'track'], p.minor, [12, 0.5, 18, 10]),
    road('road-secondary', ['secondary', 'tertiary'], p.major, [8, 0.6, 18, 16]),
    road('road-primary', ['primary', 'trunk'], p.major, [6, 0.8, 18, 20]),
    road('road-motorway', ['motorway'], p.motorway, [5, 1, 18, 24]),
    {
      id: 'road-label',
      type: 'symbol',
      source: 'basemap',
      'source-layer': 'transportation_name',
      minzoom: 13,
      layout: { 'symbol-placement': 'line', 'text-field': ['coalesce', ['get', 'name:pt'], ['get', 'name']], 'text-font': FONT, 'text-size': 11 },
      paint: { 'text-color': p.label, 'text-halo-color': p.labelHalo, 'text-halo-width': 1.4 },
    },
    {
      id: 'place-label',
      type: 'symbol',
      source: 'basemap',
      'source-layer': 'place',
      filter: ['in', ['get', 'class'], ['literal', ['city', 'town', 'village', 'suburb']]],
      layout: {
        'text-field': ['coalesce', ['get', 'name:pt'], ['get', 'name']],
        'text-font': FONT,
        'text-size': ['match', ['get', 'class'], 'city', 15, 'town', 13, 11],
      },
      paint: { 'text-color': p.label, 'text-halo-color': p.labelHalo, 'text-halo-width': 1.6 },
    },
  ];
}

function simLayers(p: Palette): LayerSpecification[] {
  return [
    { id: 'sim-road-casing', type: 'line', source: 'sim-road', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': p.simRoadCasing, 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 6, 3, 18, 40] } },
    { id: 'sim-road', type: 'line', source: 'sim-road', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': p.simRoad, 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 6, 2, 18, 32] } },
    { id: 'route-casing', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': p.routeCasing, 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 6, 5, 18, 30] } },
    { id: 'route', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': p.route, 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 6, 3.5, 18, 22] } },
    {
      id: 'poi-circle',
      type: 'circle',
      source: 'pois',
      paint: {
        'circle-radius': ['match', ['get', 'kind'], 'charger', 9, 'city', 6, 5],
        'circle-color': ['match', ['get', 'kind'], 'charger', '#e82127', 'city', '#8e8e93', '#30a46c'],
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 2,
      },
    },
    {
      id: 'poi-label',
      type: 'symbol',
      source: 'pois',
      minzoom: 9,
      layout: { 'text-field': ['get', 'name'], 'text-font': FONT_BOLD, 'text-size': 12, 'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-optional': true },
      paint: { 'text-color': p.label, 'text-halo-color': p.labelHalo, 'text-halo-width': 1.6 },
    },
  ];
}

export function buildMapStyle(theme: 'dark' | 'light', offline: boolean): StyleSpecification {
  const p = MAP_PALETTES[theme];
  const sources: StyleSpecification['sources'] = {
    'sim-road': { type: 'geojson', data: emptyLine },
    route: { type: 'geojson', data: emptyLine },
    pois: { type: 'geojson', data: emptyCollection },
  };
  if (!offline) {
    sources.basemap = {
      type: 'vector',
      url: BASEMAP_URL,
      attribution: '© <a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>',
    };
  }
  return {
    version: 8,
    glyphs: GLYPHS_URL,
    sources,
    layers: [{ id: 'background', type: 'background', paint: { 'background-color': p.background } }, ...(offline ? [] : basemapLayers(p)), ...simLayers(p)],
  };
}
