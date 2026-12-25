// Usage: pnpm ruta <slug>. Reads track.gpx, tramos.json and ficha.json; writes ruta.json.
import { readFile, writeFile } from 'node:fs/promises'
import sharp from 'sharp'
import { PASO, conDesnivel, distancia, errosEtiquetas, errosFicha, errosHistoria, errosTramos, minutosAndando, remostrar, type Punto } from '../lib/ruta.ts'

const slug = process.argv[2]
if (!slug) throw new Error('Usage: pnpm ruta <slug>')
const dir = new URL(`../data/rutas/${slug}/`, import.meta.url)
const ler = (f: string) => readFile(new URL(f, dir), 'utf8')

const gpx = await ler('track.gpx')
const liña = [...gpx.matchAll(/<trkpt\s[^>]*>/g)].map(([t]): [number, number] => {
  const attr = (n: string) => Number(t.match(new RegExp(`\\b${n}=["']([^"']+)["']`))?.[1] ?? NaN)
  return [attr('lon'), attr('lat')]
})
if (liña.length < 2 || liña.flat().some(Number.isNaN)) throw new Error('track.gpx has no valid <trkpt> line')

// GPS altitude is too noisy to add up, so altitude comes from the Mapterhorn terrain model.
const Z = 14
const LADO = 512
const teselas = new Map<string, Promise<Buffer>>()
function tesela(x: number, y: number) {
  const url = `https://tiles.mapterhorn.com/${Z}/${x}/${y}.webp`
  if (!teselas.has(url)) {
    teselas.set(url, fetch(url).then(async (r) => {
      if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`)
      return sharp(await r.arrayBuffer()).removeAlpha().raw().toBuffer()
    }))
  }
  return teselas.get(url)!
}
async function altitude([lon, lat]: [number, number]) {
  const n = 2 ** Z * LADO
  const px = Math.floor(((lon + 180) / 360) * n)
  const py = Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n)
  const t = await tesela(Math.floor(px / LADO), Math.floor(py / LADO))
  const i = ((py % LADO) * LADO + (px % LADO)) * 3
  return t[i] * 256 + t[i + 1] + t[i + 2] / 256 - 32768
}

const puntos = remostrar(liña)
const mostras = conDesnivel(puntos, await Promise.all(puntos.map(altitude)))
const { puntos: marcas, ...ficha } = JSON.parse(await ler('ficha.json'))

const MAX_DESVIO = 120
const situadas = (marcas as Punto[]).flatMap((p) => {
  const ds = puntos.map((q) => distancia(q, [p.lon, p.lat]))
  const i = ds.indexOf(Math.min(...ds))
  if (ds[i] <= MAX_DESVIO) return [{ ...p, d: i * PASO }]
  console.warn(`Skipped ${p.id}: ${Math.round(ds[i])} m from the track`)
  return []
})

const tramos = JSON.parse(await ler('tramos.json'))
const erros = errosTramos(tramos, (puntos.length - 1) * PASO)
const mal = [...errosFicha(ficha), ...errosEtiquetas({ ...ficha, puntos: situadas }), ...errosHistoria([...(marcas as Punto[]).filter((p) => p.tipo === 'historia'), ...(ficha.arredor ?? [])])]
if (mal.length) throw new Error(`ficha.json:\n  ${mal.join('\n  ')}`)
if (erros.length) throw new Error(`tramos.json:\n  ${erros.join('\n  ')}`)

const redondear = (v: number, dec: number) => Number(v.toFixed(dec))
await writeFile(new URL('ruta.json', dir), JSON.stringify({
  ...ficha,
  puntos: situadas.sort((a, b) => a.d - b.d),
  tramos,
  mostras: mostras.map(([lon, lat, ...m]) => [redondear(lon, 6), redondear(lat, 6), ...m.map((v) => redondear(v, 1))]),
}) + '\n')

const [, , , sobe, baixa] = mostras.at(-1)!
const d = (mostras.length - 1) * PASO
const alts = mostras.map((m) => m[2])
console.log(`${slug}: ${d} m, +${Math.round(sobe)} -${Math.round(baixa)}, ${Math.round(Math.min(...alts))}-${Math.round(Math.max(...alts))} m, ${Math.round(minutosAndando(d, sobe, baixa))} min walking`)
for (const p of situadas) console.log(`  ${p.d} m  ${p.id}`)
