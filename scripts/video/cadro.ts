// Runs in the browser of `pnpm video`. It draws the frame for a moment of the video, and nothing else moves:
// how long it takes to draw does not change the result.
import { MapLibreMap, Marker, setWorkerUrl, type GeoJSONSource } from 'maplibre-gl'
import { camara } from '../../lib/camara.ts'
import { RELEVO, estilo, liña } from '../../lib/estilo.ts'
import { km, num } from '../../lib/formato.ts'
import { prepararFoto } from '../../lib/foto.ts'
import { PASO, en, lonxitude, suavizar, type Lingua, type Ruta } from '../../lib/ruta.ts'

/** Seconds: the title over the whole route, the flight, and the route again. */
const [INICIO, VOO, FIN] = [3.4, 34, 4.2]
const ABAIXO = 300

const textos = {
  gl: { subida: 'de subida', provisional: 'Trazado provisional', creditos: 'Imaxe: PNOA CC BY 4.0 scne.es · Relevo: © Mapterhorn · Camiños: © OpenStreetMap' },
  es: { subida: 'de subida', provisional: 'Trazado provisional', creditos: 'Imagen: PNOA CC BY 4.0 scne.es · Relieve: © Mapterhorn · Caminos: © OpenStreetMap' },
}

const q = (s: string) => document.querySelector<HTMLElement>(s)!
const suave = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k) }

async function preparar() {
  const { ruta, lang }: { ruta: Ruta; lang: Lingua } = await (await fetch('/ruta.json')).json()
  const t = textos[lang]
  const fin = lonxitude(ruta)
  const [lons, lats] = [ruta.mostras.map((m) => m[0]), ruta.mostras.map((m) => m[1])]
  prepararFoto(ruta.slug, ruta.fondo)
  setWorkerUrl('/maplibre/maplibre-gl-worker.mjs')
  const m = new MapLibreMap({ container: 'mapa', style: estilo(ruta), center: [lons[0], lats[0]], zoom: 12, maxPitch: 75, fadeDuration: 0, attributionControl: false, centerClampedToGround: false })
  m.on('error', (e) => console.error(`map: ${e.error.message}`))
  await m.once('load')
  m.setPaintProperty('pnoa', 'raster-fade-duration', 0)

  const el = document.createElement('div')
  el.className = 'eu'
  el.innerHTML = '<i><img src="/marca/simbolo-tinta.svg" alt=""></i>'
  const eu = new Marker({ element: el, opacityWhenCovered: '1', subpixelPositioning: true }).setLngLat([lons[0], lats[0]]).addTo(m)

  const cifras = `${km(fin)} · ${num(ruta.mostras.at(-1)![3])} m ${t.subida}`
  q('h1').textContent = ruta.nome[lang]
  const onde = `${ruta.concello.nome}${ruta.provisional ? ` · ${t.provisional.toLowerCase()}` : ''}`
  q('.titulo p').innerText = `${cifras}\n${onde}`
  q('.pequeno small').textContent = onde
  q('.pequeno span').textContent = ruta.nome[lang]
  q('#total').textContent = `/ ${km(fin)}`
  q('.creditos').textContent = `ghamusinos.es · ${t.creditos}`

  const alts = ruta.mostras.map((x) => x[2])
  const [min, max] = [Math.min(...alts), Math.max(...alts)]
  const y = (a: number) => (97 - ((a - min) / (max - min)) * 92).toFixed(2)
  q('svg').setAttribute('viewBox', `0 0 ${fin} 100`)
  const silueta = (d: number) => `0,100 ${ruta.mostras.slice(0, Math.floor(d / PASO) + 1).map((x, i) => `${i * PASO},${y(x[2])}`).join(' ')} ${d},${y(en(ruta.mostras, d)[2])} ${d},100`
  q('#todo').setAttribute('points', silueta(fin))

  const historia = ruta.puntos.filter((p) => p.tipo === 'historia')
  const vista = camara(ruta.mostras, 3)
  const chan = suavizar(alts, 60)
  const padding = { top: 0, left: 0, right: 0, bottom: ABAIXO }
  type Camara = { lon: number; lat: number; alto: number; zoom: number; pitch: number; rumbo: number }
  const enVoo = (d: number): Camara => {
    const { centro, rumbo } = vista(d)
    const i = d / PASO
    const [a, b] = [chan[Math.floor(i)], chan[Math.min(chan.length - 1, Math.ceil(i))]]
    return { lon: centro[0], lat: centro[1], alto: (a + (b - a) * (i % 1)) * RELEVO, zoom: 13.9, pitch: 70, rumbo }
  }
  const caixa = m.cameraForBounds([Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)], { padding: { top: 190, left: 40, right: 40, bottom: 50 }, bearing: 165 })!
  const { lng, lat } = caixa.center as { lng: number; lat: number }
  const enteira: Camara = { lon: lng, lat, alto: 0, zoom: Math.min(caixa.zoom! - 0.35, 12.6), pitch: 48, rumbo: 165 }
  const entre = (a: Camara, b: Camara, k: number): Camara => {
    const e = (x: keyof Camara) => a[x] + (b[x] - a[x]) * k
    return { lon: e('lon'), lat: e('lat'), alto: e('alto'), zoom: e('zoom'), pitch: e('pitch'), rumbo: a.rumbo + ((((b.rumbo - a.rumbo) % 360) + 540) % 360 - 180) * k }
  }

  /** Everything that is seen at second `s`. */
  async function cadro(s: number) {
    const v = Math.min(1, Math.max(0, (s - INICIO) / VOO))
    // Constant speed, with a second to start and another to stop.
    const r = 1 / VOO
    const d = fin * (v < r ? v * v / (2 * r) : v > 1 - r ? 1 - r - (1 - v) ** 2 / (2 * r) : v - r / 2) / (1 - r)
    const saida = s - INICIO - VOO
    const c = s < INICIO ? entre({ ...enteira, rumbo: enteira.rumbo - 6 + 2 * s }, enVoo(0), suave((s - 0.9) / (INICIO - 0.9)))
      : saida > 0 ? entre(enVoo(fin), { ...enteira, rumbo: enteira.rumbo + 2 * saida }, suave(saida / 2.6)) : enVoo(d)
    m.jumpTo({ center: [c.lon, c.lat], elevation: c.alto, zoom: c.zoom, pitch: c.pitch, bearing: c.rumbo, padding })
    const [lon, lat, alt] = en(ruta.mostras, d)
    eu.setLngLat([lon, lat])
    m.getSource<GeoJSONSource>('feito')!.setData(liña([...ruta.mostras.slice(0, Math.floor(d / PASO) + 1).map((x) => [x[0], x[1]]), [lon, lat]]))

    const grande = Math.max(1 - suave((s - 2) / 0.6), suave((saida - 1.6) / 0.6))
    q('.titulo').style.opacity = String(grande)
    // The small name waits for the large one to leave.
    q('.pequeno').style.opacity = String(Math.min(suave((s - 2.6) / 0.5), 1 - suave((saida - 1.1) / 0.5)))
    q('.veo').style.opacity = String(0.4 + 0.6 * grande)
    q('#km').textContent = num(d / 1000, 1)
    q('#alt').textContent = num(alt)
    q('#feito').setAttribute('points', silueta(d))
    const preto = historia.reduce((a, b) => (Math.abs(b.d - d) < Math.abs(a.d - d) ? b : a), historia[0])
    const metros = preto ? Math.abs(preto.d - d) : Infinity
    // Between two places that are close, one goes before the other comes.
    const outra = Math.min(...historia.filter((p) => p !== preto).map((p) => Math.abs(p.d - d)), Infinity)
    q('.sitio').style.opacity = String(s < INICIO || saida > 0 ? 0 : Math.min(suave((520 - metros) / 160), suave((outra - metros) / 160)))
    if (preto) q('.sitio b').textContent = preto.nome[lang]
    await m.once('idle')
  }
  await document.fonts.load('700 20px Archivo')
  Object.assign(window, { cadro, segundos: INICIO + VOO + FIN })
}
void preparar()
