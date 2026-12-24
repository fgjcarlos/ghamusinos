// Drawing tools: smooth shapes, grain shading and rim light on canvas 2D. Coordinates are design units (1225 x 1272).
const W = 1225, H = 1272
let E = 2 // output pixels per design unit
function semilla(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
const RUIDO = (() => { const r = semilla(7), n = new Uint8Array(1 << 20); for (let i = 0; i < n.length; i++) n[i] = r() * 256; return n })()
const lenzo = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c }
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('') }
const rgba = (h, a) => `rgba(${rgb(h).join(',')},${a})`

// Points [x, y] are smooth, [x, y, 1] are corners. Returns { p: Path2D, b: [x0, y0, x1, y1] }.
function forma(pts, pechada = true) {
  const p = new Path2D(), n = pts.length, at = (i) => pechada ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]
  p.moveTo(pts[0][0], pts[0][1])
  for (let i = 0; i < (pechada ? n : n - 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2)
    const b1 = b[2] ? b : [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6]
    const c1 = c[2] ? c : [c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6]
    p.bezierCurveTo(b1[0], b1[1], c1[0], c1[1], c[0], c[1])
  }
  if (pechada) p.closePath()
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), m = 6 + (Math.max(...xs) - Math.min(...xs)) * 0.04
  return { p, b: [Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m] }
}
const recta = (pts) => forma(pts.map(([x, y]) => [x, y, 1]))
function elipse(x, y, rx, ry, r = 0) { const p = new Path2D(); p.ellipse(x, y, rx, ry, r, 0, 7); const m = Math.max(rx, ry) + 2; return { p, b: [x - m, y - m, x + m, y + m] } }
function unir(fs) { const p = new Path2D(); for (const f of fs) p.addPath(f.p); return { p, b: [0, 1, 2, 3].map((i) => Math[i < 2 ? 'min' : 'max'](...fs.map((f) => f.b[i]))) } }

function mostrar(pts, n = 14) { // samples a smooth open curve
  const o = [], at = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))]
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < n; k++) {
    const t = k / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    o.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)))
  }
  o.push(pts.at(-1).slice(0, 2)); return o
}
function cinta(pts, ancho, n) { // a ribbon of variable width: ancho(t)
  const s = mostrar(pts, n), e = [], d = []
  s.forEach(([x, y], i) => {
    const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = ancho(i / (s.length - 1)) / 2
    e.push([x - (b[1] - a[1]) / l * w, y + (b[0] - a[0]) / l * w]); d.unshift([x + (b[1] - a[1]) / l * w, y - (b[0] - a[0]) / l * w])
  })
  return forma([...e, ...d])
}

const grad = (c, x0, y0, x1, y1, ...cs) => { const g = c.createLinearGradient(x0, y0, x1, y1); cs.forEach((k, i) => Array.isArray(k) ? g.addColorStop(k[0], k[1]) : g.addColorStop(i / (cs.length - 1), k)); return g }
function mancha(c, x, y, rx, ry, cor, a = 1, rot = 0) { // soft airbrush spot
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(rx, ry)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, rgba(cor, a)); g.addColorStop(0.5, rgba(cor, a * 0.45)); g.addColorStop(1, rgba(cor, 0))
  c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore()
}
// Paints soft tones on a scratch canvas, breaks them into grain and lays them inside the shape.
function gran(c, f, pintar, forza = 0.6) {
  const M = c.getTransform(), q = [[0, 1], [2, 1], [0, 3], [2, 3]].map(([i, j]) => M.transformPoint({ x: f.b[i], y: f.b[j] }))
  const x0 = Math.max(0, Math.floor(Math.min(...q.map((p) => p.x)))), y0 = Math.max(0, Math.floor(Math.min(...q.map((p) => p.y))))
  const x1 = Math.min(c.canvas.width, Math.ceil(Math.max(...q.map((p) => p.x)))), y1 = Math.min(c.canvas.height, Math.ceil(Math.max(...q.map((p) => p.y))))
  if (x1 <= x0 || y1 <= y0) return
  const t = lenzo(x1 - x0, y1 - y0), k = t.getContext('2d', { willReadFrequently: true })
  k.setTransform(M.a, M.b, M.c, M.d, M.e - x0, M.f - y0)
  pintar(k)
  const im = k.getImageData(0, 0, t.width, t.height), d = im.data
  for (let y = 0, i = 3; y < t.height; y++) for (let x = 0; x < t.width; x++, i += 4) {
    const a = d[i]; if (!a) continue
    const r = RUIDO[((y + y0) * 1021 + (x + x0) * 1) & 1048575]
    d[i] = a * (1 - forza) + (a > r + 3 ? 255 : 0) * forza
  }
  k.putImageData(im, 0, 0)
  c.save(); c.clip(f.p); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(t, x0, y0); c.restore()
}
// Tone along the inner edge that faces away from (dx, dy): shadow or light depending on the colour.
function borde(k, f, dx, dy, blur, cor, a) {
  const q = new Path2D(); q.rect(f.b[0] - 400, f.b[1] - 400, f.b[2] - f.b[0] + 800, f.b[3] - f.b[1] + 800)
  q.addPath(f.p, new DOMMatrix([1, 0, 0, 1, dx, dy]))
  k.save(); if (blur) k.filter = `blur(${blur * E}px)`; k.fillStyle = rgba(cor, a); k.fill(q, 'evenodd'); k.restore()
}
// The standard solid: base fill, grain shadow away from the sun, grain light towards it, crisp rim.
function corpo(c, f, { cor, sombra, luz, s = 10, o = [0.6, 0.8], as = 0.75, al = 0.6, filo = 0, extra, forza }) {
  c.fillStyle = cor; c.fill(f.p)
  gran(c, f, (k) => {
    if (sombra) borde(k, f, -s * o[0], -s * o[1], s * 0.8, sombra, as)
    if (luz) borde(k, f, s * o[0] * 0.7, s * o[1] * 0.7, s * 0.6, luz, al)
    extra?.(k)
  }, forza)
  if (filo && luz) { c.save(); c.clip(f.p); borde(c, f, filo * 0.8, filo, 0, luz, 0.85); c.restore() }
}
