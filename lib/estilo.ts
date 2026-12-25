import type { StyleSpecification } from 'maplibre-gl'
import { NEBOA } from './foto.ts'
import type { Ruta } from './ruta.ts'

/** The relief a little taller than it is, so that it can be seen from above. */
export const RELEVO = 1.25

export const liña = (coordinates: number[][]) =>
  ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } }) as const

/** The map of the flight: photo, relief, the whole route and what is already done. Also for its video. */
export const estilo = (ruta: Ruta): StyleSpecification => ({
  version: 8,
  sources: {
    pnoa: {
      type: 'raster',
      tiles: ['foto://{z}/{x}/{y}'],
      // Half the real size: under zoom 14 there is no photo, so ask for one level more.
      tileSize: 128,
      maxzoom: 18,
      attribution: 'PNOA CC-BY 4.0 <a href="https://www.scne.es">scne.es</a>',
    },
    relevo: {
      type: 'raster-dem',
      tiles: ['https://tiles.mapterhorn.com/{z}/{x}/{y}.webp'],
      encoding: 'terrarium',
      tileSize: 512,
      maxzoom: 14,
      attribution: '<a href="https://mapterhorn.com/attribution">© Mapterhorn</a>',
    },
    todo: {
      type: 'geojson',
      data: liña(ruta.mostras.map(([lon, lat]) => [lon, lat])),
      attribution: '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>',
    },
    feito: { type: 'geojson', data: liña([]) },
  },
  terrain: { source: 'relevo', exaggeration: RELEVO },
  sky: {
    'sky-color': '#8fb0b8',
    'horizon-color': '#d9ddd0',
    'fog-color': NEBOA,
    'sky-horizon-blend': 0.6,
    'horizon-fog-blend': 0.7,
    'fog-ground-blend': 0.75,
  },
  layers: [
    { id: 'pnoa', type: 'raster', source: 'pnoa', paint: { 'raster-saturation': 0.12, 'raster-contrast': 0.08 } },
    { id: 'todo', type: 'line', source: 'todo', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#f0f1ec', 'line-width': 3, 'line-opacity': 0.85 } },
    { id: 'bordo', type: 'line', source: 'feito', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#161c1a', 'line-width': 9, 'line-opacity': 0.45 } },
    { id: 'feito', type: 'line', source: 'feito', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#e3b431', 'line-width': 5.5 } },
  ],
})
