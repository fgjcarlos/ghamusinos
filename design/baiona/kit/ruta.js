// Route state shared by every flight. Distances in metres; x and y are 0..1 over the terrain square, y to the south.
const RELEVO = (() => {
  const b = atob(DATOS.relevo), h = new Float32Array(b.length)
  for (let i = 0; i < h.length; i++) h[i] = (b.charCodeAt(i) / 255) * DATOS.max
  return h
})()
/** Terrain height in metres at (x, y), bilinear. 0 is the sea. */
function altura(x, y) {
  const n = DATOS.n, u = Math.min(Math.max(x, 0), 1) * (n - 1), v = Math.min(Math.max(y, 0), 1) * (n - 1)
  const i = Math.min(u | 0, n - 2), j = Math.min(v | 0, n - 2), a = u - i, b = v - j, k = j * n + i
  return (RELEVO[k] * (1 - a) + RELEVO[k + 1] * a) * (1 - b) + (RELEVO[k + n] * (1 - a) + RELEVO[k + n + 1] * a) * b
}
const LIÑA = DATOS.ruta.liña, FIN = (LIÑA.length - 1) * DATOS.ruta.paso
/** Everything the live panel shows at distance d. */
function estado(d) {
  d = Math.min(Math.max(d, 0), FIN)
  const t = d / DATOS.ruta.paso, i = Math.min(t | 0, LIÑA.length - 2), f = t - i
  const [x, y, alt, sobe, baixa] = LIÑA[i].map((v, k) => v + (LIÑA[i + 1][k] - v) * f)
  const a = LIÑA[Math.max(0, i - 2)], b = LIÑA[Math.min(LIÑA.length - 1, i + 3)]
  const metros = (Math.min(LIÑA.length - 1, i + 3) - Math.max(0, i - 2)) * DATOS.ruta.paso
  const horas = (km, s, bx) => { const h = km / 4, v = s / 400 + bx / 600; return Math.max(h, v) + Math.min(h, v) / 2 } // MIDE
  return {
    d, x, y, alt, sobe, baixa, pendente: ((b[2] - a[2]) / metros) * 100, porSubir: DATOS.ruta.sobe - sobe,
    rumbo: Math.atan2(b[1] - a[1], b[0] - a[0]),
    tramo: (DATOS.tramos.find((s) => d <= s.ata) ?? DATOS.tramos.at(-1)).tipo,
    minutos: horas(d / 1000, sobe, baixa) * 60,
    auga: DATOS.puntos.find((p) => p.tipo === 'auga' && p.d >= d),
    seguinte: DATOS.puntos.find((p) => p.tipo === 'historia' && p.d >= d),
    preto: DATOS.puntos.find((p) => p.tipo === 'historia' && Math.abs(p.d - d) <= 150),
  }
}
/** Running minutes from the start to d at a flat pace in min/km; climbs count as longer flat distance, as in lib/ruta.ts. */
function minutosCorrendo(d, ritmo = 6) {
  const e = DATOS.ruta.equivalentes, t = Math.min(Math.max(d, 0), FIN) / DATOS.ruta.paso, i = Math.min(t | 0, e.length - 2)
  return ((e[i] + (e[i + 1] - e[i]) * (t - i)) / 1000) * ritmo
}
const REDUCIDO = matchMedia('(prefers-reduced-motion: reduce)')
/** Playback clock. `pintar(voo)` runs on every change; while flying it runs every frame. */
class Voo {
  d = 0; voando = false; rapidez = 1; velocidade = 130
  constructor(pintar) { this.pintar = pintar }
  alternar() { if (this.voando) this.voando = false; else { if (this.d >= FIN) this.d = 0; this.voando = true; this.antes = performance.now(); requestAnimationFrame((t) => this.#paso(t)) } this.pintar(this) }
  ir(d) { this.d = Math.min(Math.max(d, 0), FIN); this.pintar(this) }
  #paso(t) {
    if (!this.voando) return
    const dt = Math.min(Math.max(t - this.antes, 0), 100) / 1000
    this.antes = t
    const preto = Math.min(...DATOS.puntos.filter((p) => p.tipo === 'historia').map((p) => Math.abs(p.d - this.d)))
    this.d = Math.min(FIN, this.d + this.velocidade * this.rapidez * (0.2 + 0.8 * Math.min(1, Math.max(0, (preto - 150) / 150))) * dt)
    if (this.d >= FIN) this.voando = false
    this.pintar(this)
    if (this.voando) requestAnimationFrame((u) => this.#paso(u))
  }
}
const num = (v, dec = 0) => new Intl.NumberFormat('es', { minimumFractionDigits: dec, maximumFractionDigits: dec }).format(v)
const horas = (min) => `${Math.floor(Math.round(min) / 60)} h ${String(Math.round(min) % 60).padStart(2, '0')} min`
