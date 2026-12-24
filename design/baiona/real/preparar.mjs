// Turns the downloaded open data into the files the realistic map loads.
// node design/baiona/real/preparar.mjs <cache folder> <output folder>
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import sharp from 'sharp'
import { zona } from './zona.mjs'

const [dir, saida] = process.argv.slice(2)
if (!saida) throw new Error('usage: preparar.mjs <cache folder> <output folder>')
await mkdir(saida, { recursive: true })

const { z, zl, preto, lonxe } = zona
const C = 40075016.685578488
const [X0, Y0] = preto[0], NX = preto.at(-1)[0] - X0 + 1, NY = preto.at(-1)[1] - Y0 + 1
const [XL, YL] = lonxe[0], NL = lonxe.at(-1)[0] - XL + 1
const lat0 = 42.1, k = Math.cos((lat0 * Math.PI) / 180)
const T = (C / 2 ** z) * k // metres per detailed tile
const TL = (C / 2 ** zl) * k
const N = 256, W = NX * N, H = NY * N, cela = T / N
// Local axes: x east, z south, metres, origin at the centre of the detailed area.
const ox = (NX * T) / 2, oz = (NY * T) / 2
const lx = XL * 2 ** (z - zl) - X0, ly = YL * 2 ** (z - zl) - Y0 // far corner in detailed tiles

const raw = async (f, px, canles = 3, kernel) => {
  let s = sharp(`${dir}/${f}`).removeAlpha()
  if (px) s = s.resize(px, px, { kernel: kernel ?? 'lanczos3', fit: 'fill' })
  return s.raw().toBuffer()
}
const metros = (b, i) => b[i] * 256 + b[i + 1] + b[i + 2] / 256 - 32768

// One big elevation mosaic per zoom, sampled at the corners of the cells.
async function relevo(tiles, zz, x0, y0, nx, ny, n) {
  const P = 512, M = new Float32Array(nx * P * ny * P)
  for (const [x, y] of tiles) {
    const b = await raw(`dem-${zz}-${x}-${y}.webp`)
    for (let j = 0; j < P; j++) for (let i = 0; i < P; i++) M[((y - y0) * P + j) * nx * P + (x - x0) * P + i] = metros(b, (j * P + i) * 3)
  }
  const w = nx * n + 1, h = ny * n + 1, S = new Float32Array(w * h), r = P / n
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const u = Math.min(Math.max(i * r - 0.5, 0), nx * P - 1.001), v = Math.min(Math.max(j * r - 0.5, 0), ny * P - 1.001)
    const a = u | 0, c = v | 0, fu = u - a, fv = v - c, q = c * nx * P + a
    S[j * w + i] = (M[q] * (1 - fu) + M[q + 1] * fu) * (1 - fv) + (M[q + nx * P] * (1 - fu) + M[q + nx * P + 1] * fu) * fv
  }
  return S
}
const mostrar = (S, w, h) => (u, v) => {
  u = Math.min(Math.max(u, 0), w - 1.001); v = Math.min(Math.max(v, 0), h - 1.001)
  const a = u | 0, c = v | 0, fu = u - a, fv = v - c, q = c * w + a
  return (S[q] * (1 - fu) + S[q + 1] * fu) * (1 - fv) + (S[q + w] * (1 - fu) + S[q + w + 1] * fu) * fv
}

const NF = 128, WF = NL * NF + 1
const lonxeH = await relevo(lonxe, zl, XL, YL, NL, NL, NF)
const alturaL = mostrar(lonxeH, WF, WF)
const pretoH = await relevo(preto, z, X0, Y0, NX, NY, N)
const W1 = W + 1, H1 = H + 1
// The rim of the detailed area melts into the coarse one, so the seam has no step.
const f = 2 ** (z - zl)
for (let j = 0; j < H1; j++) for (let i = 0; i < W1; i++) {
  const d = Math.min(i, j, W - i, H - j) / 40
  if (d >= 1) continue
  const e = alturaL(((i / N - lx) / f) * NF, ((j / N - ly) / f) * NF)
  pretoH[j * W1 + i] = e + (pretoH[j * W1 + i] - e) * d
}
const altura = mostrar(pretoH, W1, H1)
const chan = (x, zz) => altura((x + ox) / cela, (zz + oz) / cela)

// Distance to land for the water, in cells (two-pass chamfer). Ponds above sea level stay as photo.
function costa(S, w, h, limite) {
  const D = new Float32Array(w * h)
  for (let i = 0; i < D.length; i++) D[i] = S[i] > limite ? 0 : 1e6
  const pasa = (o, d, ps) => { for (const [n, c] of ps) if (o + n >= 0 && o + n < D.length && D[o + n] + c < D[o]) D[o] = D[o + n] + c }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) pasa(j * w + i, D, [[i ? -1 : 0, 1], [-w, 1], [i ? -w - 1 : 0, 1.414], [i < w - 1 ? -w + 1 : 0, 1.414]])
  for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) pasa(j * w + i, D, [[i < w - 1 ? 1 : 0, 1], [w, 1], [i < w - 1 ? w + 1 : 0, 1.414], [i ? w - 1 : 0, 1.414]])
  return D
}
const MAR = 0.35
// Specks of false land out at sea: low noise in both models, and lone cells of the coarse one.
function limpar(S, w, h, minimo) {
  const visto = new Uint8Array(S.length)
  for (let o = 0; o < S.length; o++) {
    if (visto[o] || S[o] <= MAR) continue
    const illa = [o]; visto[o] = 1
    let alto = 0
    for (let i = 0; i < illa.length; i++) {
      const q = illa[i], x = q % w
      alto = Math.max(alto, S[q])
      for (const n of [x ? q - 1 : -1, x < w - 1 ? q + 1 : -1, q - w, q + w]) if (n >= 0 && n < S.length && !visto[n] && S[n] > MAR) { visto[n] = 1; illa.push(n) }
    }
    if (alto < 1.8 || illa.length < minimo) for (const q of illa) S[q] = 0
  }
}
limpar(pretoH, W1, H1, 6); limpar(lonxeH, WF, WF, 5)
const Dp = costa(pretoH, W1, H1, MAR), Dl = costa(lonxeH, WF, WF, MAR)
const byte = (D, passo) => Uint8Array.from(D, (v) => Math.min(255, (v * passo) / 2)) // 2 m steps

// Heights in 5 cm steps, stored as row deltas so they compress well.
const guardar = (nome, b) => writeFile(`${saida}/${nome}`, gzipSync(Buffer.from(b.buffer, b.byteOffset, b.byteLength), { level: 9 }))
const deltas = (S, w) => {
  const q = Int16Array.from(S, (v) => Math.round(Math.max(v, -5) * 20)), r = new Int16Array(q.length)
  for (let i = 0; i < q.length; i++) r[i] = i % w ? q[i] - q[i - 1] : q[i]
  return r
}
await guardar('relevo.bin.gz', deltas(pretoH, W1))
await guardar('relevo-lonxe.bin.gz', deltas(lonxeH, WF))
await guardar('mar-lonxe.bin.gz', byte(Dl, TL / NF))
await guardar('mar.bin.gz', byte(Dp, cela))

// Photo. A mild grade takes out the bluish haze of the flight; the light comes from the scene.
const revelar = (s) => s.modulate({ saturation: 1.28 }).linear([1.22, 1.2, 1.12], [-10, -10, -11])
const orto = [], detalle = zona.detalle.map(([x, y]) => (y - Y0) * NX + x - X0)
for (const [i, [x, y]] of zona.detalle.entries()) await revelar(sharp(`${dir}/orto4-${z}-${x}-${y}.jpg`)).webp({ quality: 72 }).toFile(`${saida}/foto-${detalle[i]}-4096.webp`)
for (const [x, y] of preto) {
  const id = `${z}-${x}-${y}`, i = (y - Y0) * NX + x - X0
  await revelar(sharp(`${dir}/orto-${id}.jpg`)).webp({ quality: 74 }).toFile(`${saida}/foto-${i}-2048.webp`)
  await revelar(sharp(`${dir}/orto-${id}.jpg`)).resize(1024).webp({ quality: 74 }).toFile(`${saida}/foto-${i}-1024.webp`)
  orto[i] = await revelar(sharp(`${dir}/orto-${id}.jpg`)).resize(512).raw().toBuffer()
}
{
  const P = 768, S = NL * P
  const pezas = await Promise.all(lonxe.map(async ([x, y]) => ({ input: await revelar(sharp(`${dir}/orto-${zl}-${x}-${y}.jpg`)).resize(P).png().toBuffer(), left: (x - XL) * P, top: (y - YL) * P })))
  const b = await sharp({ create: { width: S, height: S, channels: 3, background: '#000' } }).composite(pezas).removeAlpha().raw().toBuffer()
  // Outside the photo the service returns black: paint sea or hill there.
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const q = (j * S + i) * 3
    if (b[q] + b[q + 1] + b[q + 2] > 24) continue
    const mar = alturaL((i / P) * NF, (j / P) * NF) <= MAR
    b.set(mar ? [22, 48, 74] : [62, 72, 50], q)
  }
  await sharp(b, { raw: { width: S, height: S, channels: 3 } }).resize(4096).webp({ quality: 76 }).toFile(`${saida}/foto-lonxe.webp`)
}

{ // Flat map for browsers without WebGL.
  const P = 200, pezas = await Promise.all(preto.map(async ([x, y]) => ({ input: await revelar(sharp(`${dir}/orto-${z}-${x}-${y}.jpg`)).resize(P).png().toBuffer(), left: (x - X0) * P, top: (y - Y0) * P })))
  await sharp({ create: { width: NX * P, height: NY * P, channels: 3, background: '#000' } }).composite(pezas).webp({ quality: 78 }).toFile(`${saida}/plano.webp`)
}

// Object heights of the 2009-10 lidar flight come as nine colours.
const clases = [[255, 255, 255, 0], [253, 249, 25, 3], [255, 141, 61, 7.5], [255, 0, 0, 12.5], [255, 61, 236, 17.5], [168, 0, 132, 25], [7, 179, 255, 35], [0, 91, 230, 45], [0, 0, 255, 52]]
const PA = 1024, obx = new Uint8Array(NX * PA * NY * PA), cache = new Map()
for (const [x, y] of preto) {
  const b = await raw(`alt-${z}-${x}-${y}.png`)
  for (let j = 0; j < PA; j++) for (let i = 0; i < PA; i++) {
    const q = (j * PA + i) * 3, c = (b[q] << 16) | (b[q + 1] << 8) | b[q + 2]
    let v = cache.get(c)
    if (v === undefined) {
      let m = Infinity
      for (const [r, g, a, h] of clases) { const e = (r - b[q]) ** 2 + (g - b[q + 1]) ** 2 + (a - b[q + 2]) ** 2; if (e < m) { m = e; v = h } }
      cache.set(c, v)
    }
    obx[((y - Y0) * PA + j) * NX * PA + (x - X0) * PA + i] = v
  }
}
const obxecto = (x, zz) => {
  const u = Math.floor(((x + ox) / T) * PA), v = Math.floor(((zz + oz) / T) * PA)
  return u < 0 || v < 0 || u >= NX * PA || v >= NY * PA ? 0 : obx[v * NX * PA + u]
}

// Buildings: cadastre footprint, measured height when there is one, otherwise its floors.
const mx = (m) => ((m + C / 2) / C) * 2 ** z - X0, my = (m) => ((C / 2 - m) / C) * 2 ** z - Y0
const PO = 512, ocupado = new Uint8Array(NX * PO * NY * PO)
const casas = Array.from(preto, () => []), vistos = new Set()
let medidas = 0
for (const [x, y] of preto) for (let q = 0; q < 4; q++) {
  const t = await readFile(`${dir}/casas-${z}-${x}-${y}-${q}.gml`, 'latin1')
  for (const [, id, corpo] of t.matchAll(/<bu-ext2d:BuildingPart gml:id="([^"]+)">([\s\S]*?)<\/bu-ext2d:BuildingPart>/g)) {
    if (vistos.has(id)) continue
    vistos.add(id)
    const plantas = +(corpo.match(/numberOfFloorsAboveGround>(\d+)/)?.[1] ?? 0)
    const n = corpo.match(/<gml:exterior>[\s\S]*?<gml:posList[^>]*>([^<]+)/)?.[1].trim().split(/\s+/).map(Number)
    if (!n || n.length < 8) continue
    let p = []
    for (let i = 0; i < n.length - 2; i += 2) p.push([mx(n[i]) * T - ox, my(n[i + 1]) * T - oz])
    // Drop points that add nothing to the outline.
    p = p.filter((b, i) => { const a = p.at(i - 1), c = p[(i + 1) % p.length]; return Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) > 0.12 })
    if (p.length < 3) continue
    let area = 0, cx = 0, cz = 0
    p.forEach((a, i) => { const b = p[(i + 1) % p.length]; area += (a[0] * b[1] - b[0] * a[1]) / 2; cx += a[0] / p.length; cz += a[1] / p.length })
    if (Math.abs(area) < 9) continue
    if (area < 0) p.reverse()
    const dentro = (px, pz) => { let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > pz !== p[j][1] > pz && px < ((p[j][0] - p[i][0]) * (pz - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) d = !d; return d }
    const xs = p.map((a) => a[0]), zs = p.map((a) => a[1]), hs = []
    const [x1, x2, z1, z2] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
    const paso = T / PO
    for (let v = z1; v <= z2 + paso; v += paso) for (let u = x1; u <= x2 + paso; u += paso) {
      if (dentro(u, v)) hs.push(obxecto(u, v))
      else if (!(dentro(u - paso, v) || dentro(u + paso, v) || dentro(u, v - paso) || dentro(u, v + paso))) continue
      const a = Math.floor(((u + ox) / T) * PO), b = Math.floor(((v + oz) / T) * PO)
      if (a >= 0 && b >= 0 && a < NX * PO && b < NY * PO) ocupado[b * NX * PO + a] = 1
    }
    hs.sort((a, b) => a - b)
    const med = hs[hs.length >> 1] ?? 0
    if (!plantas && med < 3) continue // courtyards and pools
    const alto = plantas ? Math.max(plantas * 3, med > 1 ? Math.min(med, plantas * 3.6 + 1.5) : 0) : Math.min(med, 9)
    if (med > 1) medidas++
    const ch = p.map((a) => chan(...a)), base = Math.min(...ch), i = Math.floor((cz + oz) / T) * NX + Math.floor((cx + ox) / T)
    if (Math.abs(cx) < ox && Math.abs(cz) < oz) casas[i].push({ p, base, alto: alto + (Math.max(...ch) - base) * 0.5 })
  }
}
{
  const s = []
  const total = casas.map((c) => c.length)
  casas.forEach((c, i) => {
    const tx = (i % NX) * T - ox, tz = Math.floor(i / NX) * T - oz
    s.push(c.length)
    for (const e of c) { s.push(e.p.length, Math.round(e.base * 20), Math.round(e.alto * 20)); for (const [a, b] of e.p) s.push(Math.round((a - tx) * 20), Math.round((b - tz) * 20)) }
  })
  await guardar('casas.bin.gz', Int16Array.from(s))
  console.log('buildings', total.reduce((a, b) => a + b, 0), 'with measured height', medidas)
}

// Trees: where the 2023 photo is wooded, with the lidar height when it was already wooded in 2010.
const ruta = JSON.parse(await readFile(new URL('../../../data/rutas/petroglifos/ruta.json', import.meta.url), 'utf8')).mostras
const via = new Uint8Array(NX * PO * NY * PO)
for (const [lon, lat] of ruta) {
  const u = (zona.tx(lon, z) - X0) * PO, v = (zona.ty(lat, z) - Y0) * PO
  for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (i * i + j * j < 10) via[Math.floor(v + j) * NX * PO + Math.floor(u + i)] = 1
}
const G = NX * PO, F = NY * PO, verde = new Uint8Array(G * F)
const cor = (u, v) => { const b = orto[Math.floor(v / PO) * NX + Math.floor(u / PO)], q = ((v % PO) * PO + (u % PO)) * 3; return [b[q], b[q + 1], b[q + 2]] }
for (let v = 0; v < F; v++) for (let u = 0; u < G; u++) {
  const [r, g, b] = cor(u, v), l = r * 0.3 + g * 0.6 + b * 0.1
  verde[v * G + u] = l < 88 && g > r * 0.98 && g > b * 0.93 ? 1 : 0
}
let sem = 7
const azar = () => ((sem = (sem * 16807) % 2147483647) / 2147483647)
const arbores = Array.from(preto, () => []), P5 = 3 // about 5.3 m between trees
for (let v = 4; v < F - 4; v += P5) for (let u = 4; u < G - 4; u += P5) {
  const a = Math.floor(u + azar() * P5), b = Math.floor(v + azar() * P5)
  if (ocupado[b * G + a] || via[b * G + a]) continue
  let n = 0
  for (let j = -4; j <= 4; j += 2) for (let i = -4; i <= 4; i += 2) n += verde[(b + j) * G + a + i] ?? 0
  if (n < 12 || azar() > n / 23) continue
  const x = ((a + 0.5) / PO) * T - ox, zz = ((b + 0.5) / PO) * T - oz, h = chan(x, zz)
  if (h < 1.5) continue
  let o = 0
  for (const [i, j] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) o = Math.max(o, obxecto(x + i, zz + j))
  const alto = o >= 7 ? Math.min(o, 24) * (0.8 + azar() * 0.35) : (n > 19 ? 9 : 5) + azar() * 5
  const c = [0, 0, 0]
  for (const [i, j] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) cor(a + i, b + j).forEach((w, m) => (c[m] += w / 5))
  const i = Math.floor(b / PO) * NX + Math.floor(a / PO)
  arbores[i].push([Math.round((x - (i % NX) * T + ox) * 60), Math.round((zz - Math.floor(i / NX) * T + oz) * 60), Math.round(alto * 10) + (azar() < 0.5 ? 512 : 0), (c[0] >> 3 << 11) | (c[1] >> 2 << 5) | c[2] >> 3])
}
await guardar('arbores.bin.gz', Uint16Array.from(arbores.flatMap((t) => [t.length & 0xffff, t.length >> 16, ...t.flat()])))
console.log('trees', arbores.reduce((a, b) => a + b.length, 0))

// The boards keep positions as 0..1 over their own square; the route gives the way back to local metres.
const DATOS = new Function(`${await readFile(new URL('../kit/datos.js', import.meta.url), 'utf8')}; return DATOS`)()
const eixo = (n, de) => {
  const a = DATOS.ruta.liña.map((p) => p[n]), b = ruta.map(de)
  const [a0, a1, b0, b1] = [Math.min(...a), Math.max(...a), Math.min(...b), Math.max(...b)], f = (b1 - b0) / (a1 - a0)
  return [b0 - a0 * f, f]
}
const xy = [...eixo(0, (m) => (zona.tx(m[0], z) - X0) * T - ox), ...eixo(1, (m) => (zona.ty(m[1], z) - Y0) * T - oz)]
await writeFile(`${saida}/mapa.json`, JSON.stringify({ T, TL, N, NX, NY, NF, NL, ox, oz, detalle, lonxe: [lx * T - ox, ly * T - oz], xy, paso: ((DATOS.ruta.liña.length - 1) * DATOS.ruta.paso) / (ruta.length - 1), eixo: ruta.map((m) => [(zona.tx(m[0], z) - X0) * T - ox, (zona.ty(m[1], z) - Y0) * T - oz].map((v) => +v.toFixed(1))) }))
