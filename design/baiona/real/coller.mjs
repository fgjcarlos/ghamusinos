// Downloads the open data behind the realistic map into a cache folder outside the repository.
// node design/baiona/real/coller.mjs <cache folder>
import { mkdir, writeFile, access } from 'node:fs/promises'
import { zona } from './zona.mjs'

const dir = process.argv[2]
if (!dir) throw new Error('usage: coller.mjs <cache folder>')
await mkdir(dir, { recursive: true })
const XUNTA = 'https://ideg.xunta.gal/servizos/rest/services'

async function coller(nome, url, tipo) {
  const f = `${dir}/${nome}`
  if (await access(f).then(() => true, () => false)) return
  for (let n = 1; ; n++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'ghamusinos/0.1 (open data download)' }, signal: AbortSignal.timeout(90_000) })
      const corpo = Buffer.from(await r.arrayBuffer())
      const ben = tipo === 'gml' ? corpo.includes('</gml:FeatureCollection>') || corpo.includes('No records founded') // open sea
        : r.headers.get('content-type')?.includes(tipo)
      if (!r.ok || !ben) throw new Error(`${r.status} ${r.headers.get('content-type')} ${corpo.subarray(0, 300)}`)
      await writeFile(f, corpo)
      return
    } catch (e) {
      if (n === 3) throw new Error(`${nome}: ${e.message}`)
      await new Promise((ok) => setTimeout(ok, 3000 * n))
    }
  }
}

const caixa = (z, x, y) => {
  const L = 40075016.685578488, t = L / 2 ** z
  return [x * t - L / 2, L / 2 - (y + 1) * t, (x + 1) * t - L / 2, L / 2 - y * t]
}
const imaxe = (servizo, op, b, px, formato) =>
  `${XUNTA}/${servizo}/${op}?bbox=${b}&bboxSR=3857&imageSR=3857&size=${px},${px}&format=${formato}&f=image`

const traballos = []
for (const [x, y] of zona.preto) {
  const b = caixa(zona.z, x, y), id = `${zona.z}-${x}-${y}`
  traballos.push([`orto-${id}.jpg`, imaxe('Raster/PNOA_2023/ImageServer', 'exportImage', b, 2048, 'jpg'), 'image'])
  traballos.push([`alt-${id}.png`, imaxe('Elevacions/AlturaObxectos_PNOA09_10/MapServer', 'export', b, 1024, 'png24'), 'image'])
  // The cadastre refuses larger areas, so every tile is asked in quarters.
  const m = (b[2] - b[0]) / 2
  for (const q of [0, 1, 2, 3]) {
    const [ox, oy] = [b[0] + (q % 2) * m, b[1] + (q >> 1) * m]
    traballos.push([`casas-${id}-${q}.gml`, `https://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx?service=wfs&version=2&request=getfeature&typenames=BU.BUILDINGPART&srsname=EPSG::3857&bbox=${[ox, oy, ox + m, oy + m].map((v) => v.toFixed(1))}`, 'gml'])
  }
  traballos.push([`dem-${id}.webp`, `https://tiles.mapterhorn.com/${zona.z}/${x}/${y}.webp`, 'image'])
}
for (const [x, y] of zona.detalle) traballos.push([`orto4-${zona.z}-${x}-${y}.jpg`, imaxe('Raster/PNOA_2023/ImageServer', 'exportImage', caixa(zona.z, x, y), 4096, 'jpg'), 'image'])
for (const [x, y] of zona.lonxe) {
  const b = caixa(zona.zl, x, y), id = `${zona.zl}-${x}-${y}`
  traballos.push([`orto-${id}.jpg`, imaxe('Raster/PNOA_2023/ImageServer', 'exportImage', b, 1024, 'jpg'), 'image'])
  traballos.push([`dem-${id}.webp`, `https://tiles.mapterhorn.com/${zona.zl}/${x}/${y}.webp`, 'image'])
}
let feitos = 0
const fallos = []
await Promise.all([0, 1, 2].map(async () => {
  for (let t; (t = traballos.shift()); ) {
    await coller(...t).catch((e) => fallos.push(e.message))
    if (++feitos % 40 === 0) console.log(feitos)
  }
}))
console.log('done', feitos, 'failed', fallos.length, fallos.slice(0, 5))
process.exitCode = fallos.length ? 1 : 0
