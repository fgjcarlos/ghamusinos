// Usage: pnpm plano <slug>. Reads ruta.json; writes plano.json and public/rutas/<slug>/plano.webp.
//
// The map to look at without coverage: IGN's topographic map (MTN, CC BY 4.0 ign.es) around the route, in one picture.
import { readFile, writeFile } from 'node:fs/promises'
import sharp, { type OverlayOptions } from 'sharp'
import { TESELA, Z, tesela, type Plano } from '../lib/plano.ts'

const slug = process.argv[2]
if (!slug) throw new Error('Usage: pnpm plano <slug>')
const datos = new URL(`../data/rutas/${slug}/`, import.meta.url)

/** Margin around the route, in tiles: about 0.5 km, so that the labels fit too. */
const MARXE = 1.1

const { mostras } = JSON.parse(await readFile(new URL('ruta.json', datos), 'utf8')) as { mostras: number[][] }
const teselas = mostras.map(([lon, lat]) => tesela(lon, lat))
const [xs, ys] = [teselas.map((t) => t[0]), teselas.map((t) => t[1])]
// On whole pixels, so that nothing is resampled.
const enPixel = (v: number) => Math.round(v * TESELA) / TESELA
const [x, y] = [enPixel(Math.min(...xs) - MARXE), enPixel(Math.min(...ys) - MARXE)]
const [ancho, alto] = [Math.round((Math.max(...xs) + MARXE - x) * TESELA), Math.round((Math.max(...ys) + MARXE - y) * TESELA)]

const [x0, y0] = [Math.floor(x), Math.floor(y)]
const [nx, ny] = [Math.floor(x + ancho / TESELA) - x0 + 1, Math.floor(y + alto / TESELA) - y0 + 1]
const pezas = Array.from({ length: nx * ny }, (_, i) => [i % nx, Math.floor(i / nx)])
const postas: OverlayOptions[] = []
for (let i = 0; i < pezas.length; i += 6) {
  postas.push(...await Promise.all(pezas.slice(i, i + 6).map(async ([a, b]) => {
    const url = `https://www.ign.es/wmts/mapa-raster?service=WMTS&request=GetTile&version=1.0.0&layer=MTN&style=default&tilematrixset=GoogleMapsCompatible&format=image/jpeg&tilematrix=${Z}&tilerow=${y0 + b}&tilecol=${x0 + a}`
    const r = await fetch(url)
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`)
    return { input: Buffer.from(await r.arrayBuffer()), left: a * TESELA, top: b * TESELA }
  })))
}
const enteiro = await sharp({ create: { width: nx * TESELA, height: ny * TESELA, channels: 3, background: '#fff' } }).composite(postas).png().toBuffer()
const { size } = await sharp(enteiro)
  .extract({ left: Math.round((x - x0) * TESELA), top: Math.round((y - y0) * TESELA), width: ancho, height: alto })
  .webp({ quality: 65, effort: 6 })
  .toFile(new URL(`../public/rutas/${slug}/plano.webp`, import.meta.url).pathname)
const plano: Plano = { x, y, ancho, alto }
await writeFile(new URL('plano.json', datos), JSON.stringify(plano) + '\n')
console.log(`${slug}: ${ancho} × ${alto}, ${Math.round(size / 1000)} kB`)
