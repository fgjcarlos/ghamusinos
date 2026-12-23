'use client'

import { MapLibreMap, Marker, setWorkerUrl, type GeoJSONSource, type StyleSpecification } from 'maplibre-gl'
import { useEffect, useMemo, useRef, useState } from 'react'
import { camara } from '@/lib/camara'
import { PASO, en, type Lingua, type Ruta } from '@/lib/ruta'
import type { textos } from '@/lib/textos'

// Turbopack does not emit MapLibre's module worker; `pnpm maplibre` copies it to public/.
setWorkerUrl('/maplibre/maplibre-gl-worker.mjs')

const liña = (coordinates: number[][]) =>
  ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } }) as const

const estilo = (ruta: Ruta): StyleSpecification => ({
  version: 8,
  sources: {
    pnoa: {
      type: 'raster',
      tiles: [
        'https://www.ign.es/wmts/pnoa-ma?service=WMTS&request=GetTile&version=1.0.0&layer=OI.OrthoimageCoverage&style=default&tilematrixset=GoogleMapsCompatible&format=image/jpeg&tilematrix={z}&tilerow={y}&tilecol={x}',
      ],
      // Half the real size: PNOA switches to satellite imagery at low zoom, so ask for one level more.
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
  terrain: { source: 'relevo', exaggeration: 1.25 },
  sky: {
    'sky-color': '#7fa9bd',
    'horizon-color': '#d5e0dc',
    'fog-color': '#c3d2cf',
    'sky-horizon-blend': 0.6,
    'horizon-fog-blend': 0.7,
    'fog-ground-blend': 0.75,
  },
  layers: [
    { id: 'pnoa', type: 'raster', source: 'pnoa', paint: { 'raster-saturation': 0.12, 'raster-contrast': 0.08 } },
    { id: 'todo', type: 'line', source: 'todo', paint: { 'line-color': '#fff', 'line-width': 2.5, 'line-opacity': 0.75 } },
    { id: 'brillo', type: 'line', source: 'feito', paint: { 'line-color': '#ffc400', 'line-width': 18, 'line-blur': 16, 'line-opacity': 0.8 } },
    { id: 'feito', type: 'line', source: 'feito', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffe34d', 'line-width': 5 } },
  ],
})

function etiqueta(clase: string, texto: string, detalle?: string) {
  const el = document.createElement('div')
  el.className = clase
  el.textContent = texto
  if (detalle) el.append(Object.assign(document.createElement('small'), { textContent: detalle }))
  return el
}

type Props = {
  ruta: Ruta
  lang: Lingua
  t: (typeof textos)['gl']
  d: number
  seguindo: boolean
  voando: boolean
  onSoltar: () => void
}

export function Mapa({ ruta, lang, t, d, seguindo, voando, onSoltar }: Props) {
  const caixa = useRef<HTMLDivElement>(null)
  const mapa = useRef<MapLibreMap>(null)
  const eu = useRef<Marker>(null)
  const pintado = useRef(-Infinity)
  const entrada = useRef<{ t0: number; lon: number; lat: number; zoom: number; pitch: number; rumbo: number; abaixo: number }>(null)
  const soltar = useRef(onSoltar)
  const [listo, setListo] = useState(false)
  const [fallo, setFallo] = useState<'senMapa' | 'falloMapa'>()
  const vista = useMemo(() => camara(ruta.mostras), [ruta])

  useEffect(() => {
    soltar.current = onSoltar
  }, [onSoltar])

  useEffect(() => {
    const [lons, lats] = [ruta.mostras.map((m) => m[0]), ruta.mostras.map((m) => m[1])]
    let m: MapLibreMap
    try {
      m = new MapLibreMap({
        container: caixa.current!,
        style: estilo(ruta),
        bounds: [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)],
        fitBoundsOptions: { padding: 40, pitch: 50, bearing: 165 },
        maxPitch: 75,
        attributionControl: { compact: false },
      })
    } catch {
      setFallo('senMapa')
      return
    }
    mapa.current = m
    m.getCanvas().setAttribute('aria-label', t.mapa)
    m.on('load', () => setListo(true))
    m.on('error', () => setFallo('falloMapa'))
    m.on('idle', () => setFallo(undefined))
    m.on('movestart', (e) => {
      if (e.originalEvent) soltar.current()
    })
    for (const c of ruta.cimas) {
      new Marker({ element: etiqueta('cima', c.nome, `${c.alt} m`), anchor: 'bottom', opacityWhenCovered: '0' })
        .setLngLat([c.lon, c.lat])
        .addTo(m)
    }
    for (const p of ruta.puntos) {
      new Marker({
        element: etiqueta(`punto ${p.tipo}`, p.tipo === 'historia' ? p.nome[lang] : ''),
        anchor: 'bottom',
        opacityWhenCovered: '0.25',
      })
        .setLngLat([p.lon, p.lat])
        .addTo(m)
    }
    eu.current = new Marker({ element: etiqueta('eu', ''), opacityWhenCovered: '0.6' })
      .setLngLat([lons[0], lats[0]])
      .addTo(m)
    return () => {
      m.remove()
      mapa.current = null
      pintado.current = -Infinity
      setListo(false)
    }
  }, [ruta, lang, t])

  // Taking off glides from wherever the camera is. Paused jumps have no frames to glide on, so they cut.
  useEffect(() => {
    const m = mapa.current
    entrada.current = null
    if (!m || !seguindo || !voando) return
    const { lng, lat } = m.getCenter()
    entrada.current = { t0: performance.now(), lon: lng, lat, zoom: m.getZoom(), pitch: m.getPitch(), rumbo: m.getBearing(), abaixo: m.getPadding().bottom ?? 0 }
  }, [seguindo, voando])

  useEffect(() => {
    const m = mapa.current
    if (!m || !listo) return
    const [lon, lat] = en(ruta.mostras, d)
    eu.current!.setLngLat([lon, lat])
    if (Math.abs(d - pintado.current) >= PASO || d === 0) {
      pintado.current = d
      const feito = ruta.mostras.slice(0, Math.floor(d / PASO) + 1).map((p) => [p[0], p[1]])
      m.getSource<GeoJSONSource>('feito')!.setData(liña([...feito, [lon, lat]]))
    }
    if (!seguindo) return

    const { centro, rumbo } = vista(d)
    const e = entrada.current
    // On small screens the card covers the lower part of the map: keep the marker above it.
    const marco = m.getContainer()
    const abaixo = marco.clientWidth <= 860 ? marco.clientHeight * 0.4 : 0
    const x = e ? Math.min(1, (performance.now() - e.t0) / 2200) : 1
    if (!e || x === 1) {
      entrada.current = null
      m.jumpTo({ center: centro, bearing: rumbo, pitch: 66, zoom: 14.6, padding: { top: 0, left: 0, right: 0, bottom: abaixo } })
      return
    }
    const k = x * x * (3 - 2 * x)
    const entre = (a: number, b: number) => a + (b - a) * k
    const xiro = ((((rumbo - e.rumbo) % 360) + 540) % 360) - 180
    m.jumpTo({
      center: [entre(e.lon, centro[0]), entre(e.lat, centro[1])],
      bearing: e.rumbo + xiro * k,
      pitch: entre(e.pitch, 66),
      zoom: entre(e.zoom, 14.6),
      padding: { top: 0, left: 0, right: 0, bottom: entre(e.abaixo, abaixo) },
    })
  }, [d, seguindo, listo, ruta, vista])

  return (
    <>
      <div ref={caixa} className="lenzo" />
      {fallo && <p className="fallo" role="status">{t[fallo]}</p>}
    </>
  )
}
