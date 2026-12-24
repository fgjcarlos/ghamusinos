// Usage: pnpm fondo <slug>. Reads ruta.json; writes fondo.json and public/rutas/<slug>/{fondo,mar}.webp.
//
// PNOA is a photo only from zoom 14 and only over Spain. Below that it is satellite imagery in other
// colours, and where there is no photo it sends black, or blurred green. This makes, once per route:
//   fondo.webp  the same photo at low resolution, gaps already filled, for everything far away
//   mar.webp    only the fill of the gaps, with a soft edge, to put over the photo nearby
// lib/foto.ts puts them together with the live photo.
import { readFile, writeFile } from 'node:fs/promises'
import sharp from 'sharp'

const slug = process.argv[2]
if (!slug) throw new Error('Usage: pnpm fondo <slug>')
const datos = new URL(`../data/rutas/${slug}/`, import.meta.url)
const publico = new URL(`../public/rutas/${slug}/`, import.meta.url)

const Z = 14
/** Tiles from the centre to the edge of the picture, and to the edge of the live photo. About 1.8 km each. */
const RAIO = 16
const RAIO_FOTO = 11
/** Pixels of the picture per tile. */
const P = 64
const N = 2 * RAIO * P

const tx = (lon: number) => ((lon + 180) / 360) * 2 ** Z
const ty = (lat: number) => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** Z

const { mostras } = JSON.parse(await readFile(new URL('ruta.json', datos), 'utf8')) as { mostras: number[][] }
const medio = (v: number[]) => Math.round((Math.min(...v) + Math.max(...v)) / 2)
const cx = medio(mostras.map((m) => tx(m[0])))
const cy = medio(mostras.map((m) => ty(m[1])))
const [x0, y0] = [cx - RAIO, cy - RAIO]

// 1. The photo, and which pixels are not one: flat black, or a flat green blur.
const foto = new Float32Array(N * N * 3)
const oco = new Uint8Array(N * N)
const terra = new Float32Array(N * N)
const sabido = new Float32Array(N * N)
const rugoso = new Float32Array(N * N)

async function tesela(i: number, j: number) {
  const url = `https://www.ign.es/wmts/pnoa-ma?service=WMTS&request=GetTile&version=1.0.0&layer=OI.OrthoimageCoverage&style=default&tilematrixset=GoogleMapsCompatible&format=image/jpeg&tilematrix=${Z}&tilerow=${y0 + j}&tilecol=${x0 + i}`
  const r = await fetch(url)
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`)
  const px = await sharp(await r.arrayBuffer()).removeAlpha().raw().toBuffer()
  const K = 256 / P
  for (let y = 0; y < P; y++) {
    for (let x = 0; x < P; x++) {
      const o = (j * P + y) * N + i * P + x
      const [m, q] = [[0, 0, 0], [0, 0, 0]]
      for (let k = 0; k < K * K; k++) {
        const s = ((y * K + Math.floor(k / K)) * 256 + x * K + (k % K)) * 3
        for (let c = 0; c < 3; c++) {
          m[c] += px[s + c] / (K * K)
          q[c] += px[s + c] ** 2 / (K * K)
        }
      }
      const liso = q.every((v, c) => v - m[c] ** 2 < 2.5)
      const negro = Math.max(...m) < 46 && m[1] < 32
      const verde = m[1] > m[2] + 12
      foto.set(m, o * 3)
      oco[o] = liso && (negro || verde) ? 1 : 0
      rugoso[o] = q.some((v, c) => v - m[c] ** 2 > 60) ? 1 : 0
      // Black says nothing about what is there. The rest of a gap is land if it is greenish, or else sea.
      terra[o] = m[1] >= m[2] ? 1 : 0
      sabido[o] = Math.max(...m) < (terra[o] ? 20 : 4) ? 0 : 1
    }
  }
}
const cola = Array.from({ length: (2 * RAIO) ** 2 }, (_, k) => [k % (2 * RAIO), Math.floor(k / (2 * RAIO))])
await Promise.all(Array.from({ length: 12 }, async () => {
  for (let t = cola.pop(); t; t = cola.pop()) await tesela(t[0], t[1])
}))

/** Chamfer distance in pixels to the nearest pixel where `de` is `valor`. */
function lonxe(de: Uint8Array, valor: number) {
  const d = Float32Array.from(de, (v) => (v === valor ? 0 : 1e6))
  const mira = (o: number, x: number, y: number, dx: number, dy: number) => {
    if (x + dx < 0 || x + dx >= N || y + dy < 0 || y + dy >= N) return
    d[o] = Math.min(d[o], d[o + dy * N + dx] + (dx && dy ? Math.SQRT2 : 1))
  }
  for (let o = 0; o < N * N; o++) for (const [a, b] of [[-1, 0], [0, -1], [-1, -1], [1, -1]]) mira(o, o % N, Math.floor(o / N), a, b)
  for (let o = N * N - 1; o >= 0; o--) for (const [a, b] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) mira(o, o % N, Math.floor(o / N), a, b)
  return d
}

/** Drops the pieces of `valor` smaller than `minimo` pixels. */
function limpar(m: Uint8Array, valor: number, minimo: number) {
  const visto = new Uint8Array(N * N)
  for (let s = 0; s < N * N; s++) {
    if (visto[s] || m[s] !== valor) continue
    const peza = [s]
    visto[s] = 1
    for (let k = 0; k < peza.length; k++) {
      const o = peza[k]
      const x = o % N
      for (const v of [x > 0 ? o - 1 : -1, x < N - 1 ? o + 1 : -1, o - N, o + N]) {
        if (v >= 0 && v < N * N && !visto[v] && m[v] === valor) {
          visto[v] = 1
          peza.push(v)
        }
      }
    }
    if (peza.length < minimo) for (const o of peza) m[o] = 1 - valor
  }
}
const KM = P / 1.8
// Close the specks in the gaps, forget the gaps that are really a dark lake, and drop loose bits of photo.
const preto = lonxe(oco, 1)
for (let o = 0; o < N * N; o++) if (preto[o] <= 3) oco[o] = 1
const boa = lonxe(oco, 0)
for (let o = 0; o < N * N; o++) if (boa[o] <= 2) oco[o] = 0
limpar(oco, 1, KM * KM)
limpar(oco, 0, 80 * KM * KM)
// The compression darkens the photo a little along the edge, so that strip goes too.
const beira = lonxe(oco, 1)
for (let o = 0; o < N * N; o++) {
  if (beira[o] <= 3) oco[o] = 1
  if (beira[o] <= 5) rugoso[o] = 0
}

/** Fills where the weight is 0 with what is around, smoothly: average down, then interpolate up. */
function encher(v: Float32Array, peso: Float32Array, n: number): Float32Array {
  if (n === 1) return v
  const h = n / 2
  const [a, b] = [new Float32Array(h * h), new Float32Array(h * h)]
  for (let o = 0; o < n * n; o++) {
    const p = Math.floor(Math.floor(o / n) / 2) * h + Math.floor((o % n) / 2)
    a[p] += v[o] * peso[o]
    b[p] += peso[o]
  }
  for (let p = 0; p < h * h; p++) {
    if (b[p]) a[p] /= b[p]
    b[p] = Math.min(1, b[p])
  }
  const groso = encher(a, b, h)
  const s = new Float32Array(n * n)
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const [u, w] = [Math.max(0, Math.min(h - 1, x / 2 - 0.25)), Math.max(0, Math.min(h - 1, y / 2 - 0.25))]
      const [i, j] = [Math.floor(u), Math.floor(w)]
      const [i1, j1] = [Math.min(h - 1, i + 1), Math.min(h - 1, j + 1)]
      const [f, g] = [u - i, w - j]
      const abaixo = (groso[j * h + i] * (1 - f) + groso[j * h + i1] * f) * (1 - g) + (groso[j1 * h + i] * (1 - f) + groso[j1 * h + i1] * f) * g
      const o = y * n + x
      s[o] = v[o] * peso[o] + abaixo * (1 - peso[o])
    }
  }
  return s
}
/** Mean of the square of 2r + 1 pixels around each one. */
function xuntar(v: Float32Array, r: number) {
  const pasar = (e: Float32Array, salto: number, outro: number) => {
    const s = new Float32Array(N * N)
    for (let f = 0; f < N; f++) {
      let suma = 0
      for (let k = -r; k < N; k++) {
        if (k + r < N) suma += e[f * outro + (k + r) * salto]
        if (k - r - 1 >= 0) suma -= e[f * outro + (k - r - 1) * salto]
        if (k >= 0) s[f * outro + k * salto] = suma / (2 * r + 1)
      }
    }
    return s
  }
  return pasar(pasar(v, 1, N), N, 1)
}
const suave = (x: number) => {
  const t = Math.max(0, Math.min(1, x))
  return t * t * (3 - 2 * t)
}

// 2. Colour for the gaps: the sea or the land next to them, and further away the usual one.
const dentro = lonxe(oco, 0)
const fora = lonxe(oco, 1)
const eTerra = encher(terra, Float32Array.from(sabido, (s, o) => (oco[o] ? s : 0)), N)
const chea = Float32Array.from(foto)
// Near a gap, water fades into the fill (a glare on the sea would end in a straight line). Land stays.
const costa = lonxe(Uint8Array.from(xuntar(rugoso, 5), (v) => (v > 0.12 ? 1 : 0)), 1)
const mestura = Float32Array.from(oco, (v, o) => (v ? 1 : (1 - suave(fora[o] / (1.6 * KM))) * suave(costa[o] / (0.5 * KM))))
for (const banda of ['mar', 'terra']) {
  const peso = new Float32Array(N * N)
  for (let o = 0; o < N * N; o++) {
    const [r, g, b] = foto.subarray(o * 3, o * 3 + 3)
    const azul = b > r + 25 && b > g + 8 && r + g + b < 260
    peso[o] = !oco[o] && fora[o] > 2 && azul === (banda === 'mar') ? 1 : 0
  }
  for (let c = 0; c < 3; c++) {
    const canle = Float32Array.from(peso, (_, o) => foto[o * 3 + c])
    const mostra = canle.filter((_, o) => peso[o] > 0).sort()
    if (!mostra.length) continue
    const usual = mostra[mostra.length >> 1]
    const cor = encher(canle, peso, N)
    for (let o = 0; o < N * N; o++) {
      if (!mestura[o]) continue
      const eT = oco[o] ? suave(eTerra[o]) : 0
      const parte = mestura[o] * (banda === 'terra' ? eT : 1 - eT)
      if (banda === 'mar') chea[o * 3 + c] *= 1 - mestura[o]
      chea[o * 3 + c] += parte * (cor[o] + (usual - cor[o]) * suave(dentro[o] / (4 * KM)))
    }
  }
}

// 3. The two pictures. The far one fades out past the live photo, into the haze.
const marco = (o: number) => {
  const d = Math.max(Math.abs((o % N) + 0.5 - N / 2), Math.abs(Math.floor(o / N) + 0.5 - N / 2)) / P
  return 1 - suave((d - RAIO_FOTO) / (RAIO - RAIO_FOTO))
}
async function gardar(nome: string, lado: number, alfa: (o: number) => number, quality: number) {
  const px = new Uint8Array(N * N * 4)
  for (let o = 0; o < N * N; o++) {
    for (let c = 0; c < 3; c++) px[o * 4 + c] = Math.round(chea[o * 3 + c])
    px[o * 4 + 3] = Math.round(255 * alfa(o))
  }
  const { size } = await sharp(px, { raw: { width: N, height: N, channels: 4 } })
    .resize(lado)
    .webp({ quality, alphaQuality: 90, effort: 6 })
    .toFile(new URL(nome, publico).pathname)
  console.log(`${nome}: ${Math.round(size / 1000)} kB`)
}
await Promise.all([
  gardar('fondo.webp', N, marco, 62),
  gardar('mar.webp', N / 2, (o) => Math.max(mestura[o], 1 - suave(fora[o] / (0.7 * KM))), 70),
])

await writeFile(new URL('fondo.json', datos), JSON.stringify({ x: x0, y: y0, lado: 2 * RAIO, marxe: RAIO - RAIO_FOTO }) + '\n')
