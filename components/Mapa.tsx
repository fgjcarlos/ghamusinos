'use client'

import { MapLibreMap, Marker, setWorkerUrl, type GeoJSONSource, type StyleSpecification } from 'maplibre-gl'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Forma } from './Forma'
import { camara } from '@/lib/camara'
import { NEBOA, prepararFoto } from '@/lib/foto'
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
  terrain: { source: 'relevo', exaggeration: 1.25 },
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

/** The marker: the symbol on a disc, standing on the exact point. */
function ghamusino() {
  const el = etiqueta('eu', '')
  const disco = document.createElement('i')
  disco.append(Object.assign(new Image(34, 34), { src: '/marca/simbolo-tinta.svg', alt: '' }))
  el.append(disco)
  return el
}

function etiqueta(clase: string, texto: string, detalle?: string) {
  const el = document.createElement('div')
  el.className = clase
  if (texto) el.append(Object.assign(document.createElement('span'), { textContent: texto }))
  if (detalle) el.append(Object.assign(document.createElement('small'), { textContent: detalle }))
  return el
}

/** Labels in order of importance. One that would cover another, the marker or the header is hidden. */
function colocar(m: MapLibreMap, eu: Marker, etiquetas: Marker[]) {
  const caixa = (x: Marker, ancho: number, alto: number) => {
    const p = m.project(x.getLngLat())
    return [p.x - ancho / 2, p.y - alto, p.x + ancho / 2, p.y]
  }
  const cabeceira = [-1e5, -1e5, 1e5, 78]
  const postas = [cabeceira, caixa(eu, 50, 66)]
  for (const x of etiquetas) {
    const el = x.getElement()
    const a = caixa(x, el.offsetWidth + 6, el.offsetHeight + 4)
    const choca = postas.some((b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3])
    el.classList.toggle('sen-sitio', choca)
    if (!choca) postas.push(a)
  }
}

type Props = {
  ruta: Ruta
  lang: Lingua
  t: (typeof textos)['gl']
  d: number
  seguindo: boolean
  voando: boolean
  /** Pixels of the map that the panel and the card cover. */
  tapado: () => { abaixo: number; esquerda: number }
  onSoltar: () => void
}

export function Mapa({ ruta, lang, t, d, seguindo, voando, tapado, onSoltar }: Props) {
  const caixa = useRef<HTMLDivElement>(null)
  const mapa = useRef<MapLibreMap>(null)
  const eu = useRef<Marker>(null)
  const pintado = useRef(-Infinity)
  const entrada = useRef<{ t0: number; lon: number; lat: number; zoom: number; pitch: number; rumbo: number }>(null)
  const recheo = useRef({ abaixo: 0, esquerda: 0 })
  const soltar = useRef(onSoltar)
  const [listo, setListo] = useState(false)
  const [fallo, setFallo] = useState<'senMapa' | 'falloMapa'>()
  const vista = useMemo(() => camara(ruta.mostras), [ruta])

  useEffect(() => {
    soltar.current = onSoltar
  }, [onSoltar])

  useEffect(() => {
    const [lons, lats] = [ruta.mostras.map((m) => m[0]), ruta.mostras.map((m) => m[1])]
    const { orixe } = prepararFoto(ruta.slug, ruta.fondo)
    let m: MapLibreMap
    try {
      m = new MapLibreMap({
        container: caixa.current!,
        style: estilo(ruta),
        bounds: [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)],
        fitBoundsOptions: { padding: { top: 90, left: 40, right: 40, bottom: tapado().abaixo + 40 }, pitch: 50, bearing: 165 },
        maxPitch: 75,
        attributionControl: { compact: innerWidth <= 760 },
      })
    } catch {
      setFallo('senMapa')
      return
    }
    mapa.current = m
    // Further out the edge of the prepared picture would show.
    m.setMinZoom(Math.min(11, m.getZoom()))
    m.getCanvas().setAttribute('aria-label', t.mapa)
    m.on('load', () => setListo(true))
    m.on('error', () => setFallo('falloMapa'))
    // Tiles that fail also count as loaded, and some need no network, so only a photo that arrives clears the warning.
    m.on('sourcedata', (e) => {
      if (e.sourceId !== 'pnoa' || e.tile?.state !== 'loaded') return
      const { z, x, y } = e.tile.tileID.canonical
      if (orixe(z, x, y) !== 'fondo') setFallo(undefined)
    })
    m.on('movestart', (e) => {
      if (e.originalEvent) soltar.current()
    })
    const cimas: Marker[] = []
    const historia: Marker[] = []
    const auga: Marker[] = []
    for (const c of ruta.cimas) {
      cimas.push(new Marker({ element: etiqueta('cima-monte', c.nome, `${c.alt} m`), anchor: 'bottom', opacityWhenCovered: '0' })
        .setLngLat([c.lon, c.lat])
        .addTo(m))
    }
    for (const p of ruta.puntos) {
      (p.tipo === 'historia' ? historia : auga).push(new Marker({
        element: etiqueta(`punto ${p.tipo}`, p.tipo === 'historia' ? p.nome[lang] : ''),
        anchor: 'bottom',
        opacityWhenCovered: '0.25',
      })
        .setLngLat([p.lon, p.lat])
        .addTo(m))
    }
    const marca = new Marker({ element: ghamusino(), opacityWhenCovered: '0.6' })
      .setLngLat([lons[0], lats[0]])
      .addTo(m)
    eu.current = marca
    m.on('render', () => colocar(m, marca, [...historia, ...cimas, ...auga]))
    return () => {
      m.remove()
      mapa.current = null
      pintado.current = -Infinity
      setListo(false)
    }
  }, [ruta, lang, t, tapado])

  // Taking off glides from wherever the camera is. Paused jumps have no frames to glide on, so they cut.
  useEffect(() => {
    const m = mapa.current
    entrada.current = null
    if (!m || !seguindo || !voando) return
    const { lng, lat } = m.getCenter()
    entrada.current = { t0: performance.now(), lon: lng, lat, zoom: m.getZoom(), pitch: m.getPitch(), rumbo: m.getBearing() }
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
    // Keep the marker in the part that stays visible. In flight it moves there little by little.
    const quere = tapado()
    const paso = voando ? 0.07 : 1
    recheo.current.abaixo += (quere.abaixo - recheo.current.abaixo) * paso
    recheo.current.esquerda += (quere.esquerda - recheo.current.esquerda) * paso
    const padding = { top: 0, left: recheo.current.esquerda, right: 0, bottom: recheo.current.abaixo }
    const x = e ? Math.min(1, (performance.now() - e.t0) / 2200) : 1
    if (!e || x === 1) {
      entrada.current = null
      m.jumpTo({ center: centro, bearing: rumbo, pitch: 66, zoom: 14.6, padding })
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
      padding,
    })
  }, [d, seguindo, voando, listo, ruta, vista, tapado])

  return (
    <section className="mapa" aria-label={t.mapa}>
      <div ref={caixa} className={listo ? 'lenzo listo' : 'lenzo'} />
      {!listo && (
        <div className="agarda">
          <Forma ruta={ruta} d={d} />
          <p role="status">{fallo ? t[fallo] : t.cargando}</p>
        </div>
      )}
      {listo && fallo && <p className="fallo" role="status">{t[fallo]}</p>}
    </section>
  )
}
