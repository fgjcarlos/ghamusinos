// MapView: 2D map showing the track polyline. Issue 125.
// Wraps maplibre-gl with cleanup on unmount. Uses OpenStreetMap
// raster tiles (no API key, no auth) for development. The CSP will
// need to allow `img-src` and `worker-src` to those tiles; that's a
// separate follow-up.

import { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { LngLatBoundsLike, StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import styles from './MapView.module.css';

export type LngLat = [number, number];

export interface MapViewProps {
  coordinates: LngLat[];
  height?: number;
  startLabel?: string;
  endLabel?: string;
  /** Sections of the track drawn on top of it (e.g. an activity's climbs). */
  highlights?: LngLat[][];
  /** Index in `highlights` drawn emphasised (hovered or selected). */
  activeHighlight?: number | null;
  /** Index in `highlights` the map zooms to; `null` fits the whole track. */
  focusHighlight?: number | null;
  onHighlightClick?: (index: number) => void;
}

// Maplibre paints via its own JS style object — CSS variables from
// tokens.css don't reach there. These mirror the exact values in
// web/src/styles/tokens.css; if the token changes, update both.
const ACCENT_COLOR = '#7fc689'; // --gh-accent
const RISK_COLOR = '#f0735a'; // --gh-risk
const WARN_COLOR = '#f5c451'; // --gh-warn

const EMPTY_HIGHLIGHTS: LngLat[][] = [];
const NO_ACTIVE = -1;

function highlightsData(highlights: LngLat[][]) {
  return {
    type: 'FeatureCollection' as const,
    features: highlights
      .map((coords, idx) => ({
        type: 'Feature' as const,
        properties: { idx },
        geometry: { type: 'LineString' as const, coordinates: coords },
      }))
      .filter((f) => f.geometry.coordinates.length >= 2),
  };
}

function boundsOf(coords: LngLat[]): LngLatBoundsLike {
  const lons = coords.map(([lng]) => lng);
  const lats = coords.map(([, lat]) => lat);
  return [
    [Math.min(...lons), Math.min(...lats)],
    [Math.max(...lons), Math.max(...lats)],
  ];
}

const OSM_RASTER_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'osm',
      type: 'raster',
      source: 'osm',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

export function MapView({
  coordinates,
  height = 360,
  startLabel = 'Inicio',
  endLabel = 'Fin',
  highlights = EMPTY_HIGHLIGHTS,
  activeHighlight = null,
  focusHighlight = null,
  onHighlightClick,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const loadedRef = useRef(false);
  // Highlight the camera last framed (null = whole track, as on creation).
  // The camera only moves when the focus itself changes, so a new highlights
  // array (e.g. climbs arriving late) never undoes the user's pan or zoom.
  const framedRef = useRef<number | null>(null);
  // Latest highlight props, read by the load handler without re-creating
  // the map every time the selection changes.
  const highlightsRef = useRef(highlights);
  const activeRef = useRef(activeHighlight);
  const clickRef = useRef(onHighlightClick);
  highlightsRef.current = highlights;
  activeRef.current = activeHighlight;
  clickRef.current = onHighlightClick;

  useEffect(() => {
    if (!containerRef.current || coordinates.length < 2) return;

    const bounds = boundsOf(coordinates);

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: OSM_RASTER_STYLE,
      bounds,
      fitBoundsOptions: { padding: 40 },
    });
    mapRef.current = map;
    framedRef.current = null;
    // End-to-end tests (#393) read the map's state from its container.
    // VITE_E2E is only set by the Playwright dev server, so production
    // builds drop this branch.
    if (import.meta.env.VITE_E2E) {
      (containerRef.current as HTMLDivElement & { __map?: maplibregl.Map }).__map = map;
    }

    const onLoad = () => {
      // Drop the previous polyline + markers if a re-load happens.
      if (map.getLayer('track-line')) map.removeLayer('track-line');
      if (map.getSource('track')) map.removeSource('track');
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];

      map.addSource('track', {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'LineString',
            coordinates,
          },
        },
      });
      map.addLayer({
        id: 'track-line',
        type: 'line',
        source: 'track',
        paint: {
          // Token colour: green for the route line.
          'line-color': ACCENT_COLOR,
          'line-width': 3,
        },
      });

      map.addSource('highlights', {
        type: 'geojson',
        data: highlightsData(highlightsRef.current),
      });
      map.addLayer({
        id: 'highlights-line',
        type: 'line',
        source: 'highlights',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': WARN_COLOR, 'line-width': 5, 'line-opacity': 0.75 },
      });
      map.addLayer({
        id: 'highlights-active',
        type: 'line',
        source: 'highlights',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': WARN_COLOR, 'line-width': 8 },
        filter: ['==', ['get', 'idx'], activeRef.current ?? NO_ACTIVE],
      });
      map.on('click', 'highlights-line', (e) => {
        const idx = e.features?.[0]?.properties?.idx;
        if (typeof idx === 'number') clickRef.current?.(idx);
      });
      map.on('mouseenter', 'highlights-line', () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', 'highlights-line', () => {
        map.getCanvas().style.cursor = '';
      });
      loadedRef.current = true;

      const start = coordinates[0];
      const end = coordinates[coordinates.length - 1];
      if (start) {
        const startMarker = new maplibregl.Marker({ color: ACCENT_COLOR })
          .setLngLat(start)
          .setPopup(new maplibregl.Popup({ offset: 16 }).setHTML(`<strong>${startLabel}</strong>`))
          .addTo(map);
        markersRef.current.push(startMarker);
      }
      if (end) {
        const endMarker = new maplibregl.Marker({ color: RISK_COLOR })
          .setLngLat(end)
          .setPopup(new maplibregl.Popup({ offset: 16 }).setHTML(`<strong>${endLabel}</strong>`))
          .addTo(map);
        markersRef.current.push(endMarker);
      }
    };

    map.on('load', onLoad);

    return () => {
      loadedRef.current = false;
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.off('load', onLoad);
      map.remove();
      mapRef.current = null;
    };
  }, [coordinates, startLabel, endLabel]);

  // Keep the highlight source in step with the prop once the map is ready.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    const source = map.getSource('highlights') as maplibregl.GeoJSONSource | undefined;
    source?.setData(highlightsData(highlights));
  }, [highlights]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    map.setFilter('highlights-active', ['==', ['get', 'idx'], activeHighlight ?? NO_ACTIVE]);
  }, [activeHighlight]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current || coordinates.length < 2) return;
    const focused = focusHighlight === null ? undefined : highlights[focusHighlight];
    const valid = focused !== undefined && focused.length >= 2;
    const key = valid ? focusHighlight : null;
    if (key === framedRef.current) return;
    framedRef.current = key;
    map.fitBounds(boundsOf(valid ? focused : coordinates), { padding: 60, maxZoom: 16 });
  }, [focusHighlight, highlights, coordinates]);

  return (
    <div
      ref={containerRef}
      className={styles.map}
      style={{ height: `${height}px` }}
      data-testid="map-view"
      role="region"
      aria-label="Mapa del track"
    />
  );
}
