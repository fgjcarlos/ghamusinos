// The drawn walk: the real profile seen from the side, in layers of air, under the light of the hour.
// const p = new Paseo(canvas); p.pintar({ d, hora, t, fase, anda }) draws the walker at d metres. Needs cartel.js, gravado.js, ruta.js.
const HORAS = [
  // hour, zenith, middle, horizon, sun, hill, how much the air veils
  [7, '#9FB0B0', '#D3D6C9', '#F0D9A8', '#F3C86A', '#46594D', 1.1],
  [10, '#A5BABC', '#CEDAD5', '#EEEBD6', '#FBE7A6', '#526A53', 0.95],
  [13, '#9DB8BE', '#C6D6D4', '#E9EDE2', '#FFF3CB', '#58735A', 0.85],
  [17, '#A3B4AF', '#D6D3BA', '#F1D898', '#F2C04E', '#4F6650', 0.95],
  [19, '#8D9C98', '#D8B88B', '#F2B55C', '#EE8F3A', '#3B4C42', 1.1],
  [20.5, '#4B5A5C', '#94796A', '#D98A4B', '#D8622F', '#25322D', 1.2],
]
/** Light of an hour: { alto, medio, horizonte, sol, monte, aire }. */
function luzDe(h) {
  const i = Math.max(1, HORAS.findIndex((x) => x[0] >= h) < 0 ? HORAS.length - 1 : HORAS.findIndex((x) => x[0] >= h))
  const a = HORAS[i - 1], b = HORAS[i], t = Math.min(Math.max((h - a[0]) / (b[0] - a[0]), 0), 1), m = (k) => mesturar(a[k], b[k], t)
  return { alto: m(1), medio: m(2), horizonte: m(3), sol: m(4), monte: m(5), aire: a[6] + (b[6] - a[6]) * t }
}
const rgba = (h, a) => `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`
const ruido1 = (x) => { const i = Math.floor(x), f = x - i, h = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s) }, u = f * f * (3 - 2 * f); return h(i) * (1 - u) + h(i + 1) * u }

class Paseo {
  constructor(canvas) {
    this.cv = canvas; this.c = canvas.getContext('2d'); this.fronte = new Map()
    const rng = semilla(2027)
    // Few sizes and turns on purpose: every stamp is printed once and reused.
    // What grows where, from the terrain type of each stretch. Fixed seed: walking back shows the same trees.
    this.cousas = []
    for (let d = 60; d < FIN - 40; d += 34) {
      const e = estado(d), r = rng(), alto = chan(d)
      if (DATOS.puntos.some((p) => p.tipo === 'historia' && d > p.d - 120 && d < p.d + 640) || (d > 8330 && d < 8900)) continue
      let tipo = null
      if (e.tramo === 'urbano') tipo = r < 0.62 ? 'casa' : r < 0.7 ? 'arbore' : null
      else if (alto > 430) tipo = r < 0.2 ? 'penedo' : r < 0.5 ? 'toxo' : null
      else tipo = r < 0.42 ? 'pino' : r < 0.55 ? 'arbore' : r < 0.68 ? 'toxo' : r < 0.74 ? 'penedo' : null
      if (tipo) this.cousas.push({ d: d + rng() * 26, tipo, s: [0.74, 0.96, 1.22][Math.floor(rng() * 3)], x: Math.floor(rng() * 5), lonxe: rng() < 0.45 })
    }
    this.po = Array.from({ length: 26 }, () => [rng(), rng(), 0.4 + rng() * 1.4, rng() * 7])
  }
  medir() {
    const r = this.cv.getBoundingClientRect()
    this.W = Math.max(300, r.width); this.H = Math.max(300, r.height)
    this.dpr = Math.min(devicePixelRatio || 1, this.W < 700 ? 2 : 1.6) * (this.calidade ?? 1)
    this.cv.width = Math.round(this.W * this.dpr); this.cv.height = Math.round(this.H * this.dpr)
    this.fronte.clear()
  }
  /** Out-of-focus plant close to the lens. */
  _preto(nome, alto) {
    const k = nome + alto
    if (!this.fronte.has(k)) {
      const m = 30, w = alto * 1.7 + m * 2, c = document.createElement('canvas')
      c.width = w; c.height = alto + m * 2
      const x = c.getContext('2d')
      x.filter = `blur(${Math.round(alto / 38)}px)`
      x.translate(w / 2, alto + m); x.scale(alto, alto); ASSETS[nome](x)
      x.setTransform(1, 0, 0, 1, 0, 0); x.filter = 'none'; x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(17,23,21,.86)'; x.fillRect(0, 0, c.width, c.height)
      this.fronte.set(k, c)
    }
    return this.fronte.get(k)
  }
  pintar({ d, hora = 12, t = 0, fase = 0, anda = false }) {
    const { c, W, H } = this, L = luzDe(hora), mob = W < 700
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    const pxm = mob ? W / 900 : W / 2100, ax = W * (mob ? 0.4 : 0.56), cam = chan(d), altS = pxm * (mob ? 1.9 : 2.2)
    const X = (m) => (m - d) * pxm + ax, base = H * (mob ? 0.7 : 0.72), Y = (a) => base - (a - cam) * altS
    const yH = H * (0.5 + 0.1 * Math.min(1, cam / 524)) // the horizon drops as you climb

    // sky and sun
    let g = c.createLinearGradient(0, 0, 0, yH * 1.05)
    g.addColorStop(0, L.alto); g.addColorStop(0.62, L.medio); g.addColorStop(1, L.horizonte)
    c.fillStyle = g; c.fillRect(0, 0, W, H)
    const p = Math.min(Math.max((hora - 7) / 13.2, 0), 1), sx = W * (0.62 + 0.3 * p), sy = yH - Math.sin(p * Math.PI) * H * 0.36 + H * 0.02, sr = Math.min(W, H) * (0.05 + 0.035 * Math.abs(p - 0.5) * 2)
    g = c.createRadialGradient(sx, sy, 0, sx, sy, H * 0.75)
    g.addColorStop(0, rgba(L.sol, 0.75)); g.addColorStop(0.18, rgba(L.sol, 0.32)); g.addColorStop(1, rgba(L.sol, 0))
    c.fillStyle = g; c.fillRect(0, 0, W, H)
    c.fillStyle = mesturar(L.sol, '#FFFFFF', 0.35); c.beginPath(); c.arc(sx, sy, sr, 0, 7); c.fill()

    // long thin clouds
    for (let i = 0; i < 7; i++) {
      const w = W * (0.22 + ruido1(i * 3.3) * 0.3), x = ((((i * 0.37 + t * 0.0016 * (1 + i % 3) - d * 0.00001) % 1.5) + 1.5) % 1.5) * W - w * 0.4, y = H * (0.07 + ruido1(i * 7.7) * 0.3), h = H * (0.006 + ruido1(i * 1.9) * 0.012)
      c.save(); c.translate(x + w / 2, y); c.scale(w / 2, h * 1.8); g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, rgba(mesturar(L.horizonte, '#FFFFFF', 0.5), 0.6)); g.addColorStop(1, rgba(mesturar(L.horizonte, '#FFFFFF', 0.5), 0))
      c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore()
    }

    // sea, with the Cíes and the path of the sun
    g = c.createLinearGradient(0, yH, 0, H)
    g.addColorStop(0, mesturar(L.horizonte, '#5C7376', 0.42)); g.addColorStop(0.35, mesturar(L.monte, '#34494C', 0.65))
    c.fillStyle = g; c.fillRect(0, yH, W, H - yH)
    c.fillStyle = mesturar(L.monte, L.horizonte, 0.66)
    for (const [x, w, h] of [[0.1, 0.09, 0.026], [0.2, 0.12, 0.036], [0.325, 0.07, 0.018]]) {
      const x0 = W * (x - d * 0.000004), ww = W * w * (mob ? 1.8 : 1), hh = H * h
      c.beginPath(); c.moveTo(x0, yH + 1); c.bezierCurveTo(x0 + ww * 0.08, yH - hh * 1.2, x0 + ww * 0.4, yH - hh * 1.25, x0 + ww * 0.62, yH - hh * 0.6); c.bezierCurveTo(x0 + ww * 0.8, yH - hh * 0.3, x0 + ww * 0.9, yH, x0 + ww, yH + 1); c.fill()
    }
    for (let i = 0; i < 46; i++) {
      const f = (i + 0.5) / 46, y = yH + 2 + f * f * H * 0.24, w = (6 + f * W * 0.09) * (0.5 + ruido1(i * 5.1 + t * 0.7)), o = (ruido1(i * 2.7) - 0.5) * W * (0.02 + f * 0.16)
      c.fillStyle = rgba(L.sol, 0.5 * (1 - f) * (0.4 + 0.6 * ruido1(i + t * 1.3))); c.beginPath(); c.ellipse(sx + o, y, w, 0.8 + f * 1.6, 0, 0, 7); c.fill()
    }

    // ranges: each one closer, darker and less veiled; mist gathers at their feet
    const serras = [[9, 0.16, 5200, 0.8, 0], [6, 0.26, 2500, 0.62, 0], [3.9, 0.4, 900, 0.44, 5], [2.4, 0.58, -600, 0.27, 9], [1.55, 0.78, 420, 0.13, 14]]
    const mar = Math.max(0, 1 - cam / 120) // on the coast the ranges sink and the sea shows
    serras.forEach(([lonxe, amp, des, veo, copa], n) => {
      if (n < 2 && mar > 0.6) return
      const cor = mesturar(L.monte, L.horizonte, Math.min(0.92, veo * L.aire)), peS = yH + H * (0.015 + n * 0.045 + mar * 0.05)
      const alt = (x) => {
        const m = d / lonxe + (x - ax) / pxm / (0.5 + 1.6 / lonxe) + des + n * 777, q = ((m % FIN) + FIN) % FIN
        const a = chan(q) * amp * (0.55 + 0.45 * Math.min(1, cam / 200 + 0.4)) + ruido1(m / 420) * 46 * amp
        const tree = copa ? (Math.abs(ruido1(m / (3.2 + n * 1.1)) - 0.5) * 1.6 + ruido1(m / 1.7) * 0.5) * copa * (ruido1(m / 260 + n) > 0.36 ? 1 : 0.12) : 0
        return peS - (a * H * (1 - mar * 0.72)) / 1250 - tree * (H / 900) + (cam / 524) * H * 0.05 * n
      }
      c.beginPath(); c.moveTo(0, H)
      for (let x = 0; x <= W + 6; x += copa ? 3 : 8) c.lineTo(x, alt(x))
      c.lineTo(W, H); c.closePath()
      g = c.createLinearGradient(0, yH - H * 0.24, 0, peS + H * 0.16)
      g.addColorStop(0, cor); g.addColorStop(0.55, cor); g.addColorStop(1, mesturar(cor, L.horizonte, 0.5))
      c.fillStyle = g; c.fill()
    })
    // light spilling over the ranges
    c.globalCompositeOperation = 'soft-light'
    g = c.createRadialGradient(sx, sy, 0, sx, sy, W * 0.7); g.addColorStop(0, rgba(L.sol, 0.85)); g.addColorStop(1, rgba(L.sol, 0))
    c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'

    // the hill you walk on
    const chanY = (x) => Y(chan(Math.min(Math.max(d + (x - ax) / pxm, -400), FIN + 400)))
    const obx = (o) => {
      const x = X(o.d); if (x < -160 || x > W + 160) return
      const h = (H / 900) * (mob ? 0.86 : 1) * o.s, y = chanY(x) + 5, v = { xiro: o.x * 1.05, picado: 0.2 }
      if (o.tipo === 'pino') GSEL.pino(150 * h, v).debuxar(c, x, y)
      else if (o.tipo === 'arbore') GSEL.arbore(112 * h, v).debuxar(c, x, y)
      else if (o.tipo === 'casa') GSEL.casa(92 * h, { xiro: o.x % 2 ? 2.1 : 0.5, picado: 0.22 }).debuxar(c, x, y)
      else if (o.tipo === 'penedo') GSEL.penaEscura(46 * h, v).debuxar(c, x, y + 4)
      else ponSelo(c, selo('toxo', 52 * h, 1.1, ASSETS.toxo), x, y + 4, 52 * h)
    }
    this.cousas.filter((o) => o.lonxe).forEach(obx)
    for (const q of DATOS.puntos) {
      const x = X(q.d) + (q.tipo === 'historia' ? (mob ? W * 0.36 : H * 0.3) : 0); if (x < -400 || x > W + 400) continue
      const y = chanY(x) + 4, k = H * (mob ? 0.8 : 1)
      if (q.tipo === 'auga') GSEL.fonte(k * 0.075, { xiro: 0.5, picado: 0.2 }).debuxar(c, x, y)
      else if (q.id === 'virxe-da-rocha') { GSEL.penaEscura(k * 0.1, { xiro: 1.2, picado: 0.2 }).debuxar(c, x, y + 8); GSEL.virxe(k * 0.36, { xiro: 0.5, picado: 0.05 }).debuxar(c, x, y - k * 0.05) }
      else if (q.id === 'outeiro-dos-lameiros') ponSelo(c, selo('roca', k * 0.27, 1.9, ASSETS.rocaGravada), x, y + 8, k * 0.27)
      else GSEL.cruceiro(k * 0.29, { xiro: 0.5, picado: 0.12 }).debuxar(c, x, y)
    }
    { const x = X(8430) + H * 0.2; if (x > -300 && x < W + 300) { ponSelo(c, selo('fito', H * 0.13, 0.8, ASSETS.fito), x, chanY(x) + 4, H * 0.13); ponSelo(c, selo('cabalo', H * 0.12, 1.4, (k) => ASSETS.cabalo(k)), x + H * 0.24, chanY(x + H * 0.24) + 4, H * 0.12, true) } }
    this.cousas.filter((o) => !o.lonxe).forEach(obx)

    c.beginPath(); c.moveTo(-4, H)
    for (let x = -4; x <= W + 8; x += 7) c.lineTo(x, chanY(x))
    c.lineTo(W + 8, H); c.closePath()
    g = c.createLinearGradient(0, base - H * 0.12, 0, H)
    g.addColorStop(0, mesturar(L.monte, '#1B2320', 0.42)); g.addColorStop(0.45, '#1B2320'); g.addColorStop(1, '#161C1A')
    c.fillStyle = g; c.fill()
    // grass on the edge
    c.strokeStyle = mesturar(L.monte, '#1B2320', 0.3); c.lineWidth = 1.3; c.beginPath()
    for (let m = Math.floor((d - ax / pxm) / 5) * 5; X(m) < W + 6; m += 5) { const r = ruido1(m * 0.71); if (r < 0.35) continue; const x = X(m), y = chanY(x), h = 3 + r * 9; c.moveTo(x, y + 2); c.quadraticCurveTo(x + 1, y - h * 0.6, x + (ruido1(m) - 0.4) * 7 + Math.sin(t * 1.4 + m) * 1.2, y - h) }
    c.stroke()
    // the path: gorse where you have been
    const via = (a, b, cor, w) => { if (X(b) < 0 || X(a) > W) return; c.beginPath(); for (let x = Math.max(X(a), -10); x <= Math.min(X(b), W + 10); x += 5) c.lineTo(x, chanY(x) + 1.5); c.strokeStyle = cor; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke() }
    via(d, FIN, 'rgba(240,241,236,.5)', 2.5)
    via(0, d, 'rgba(227,180,49,.22)', 15); via(0, d, '#E3B431', 5)

    const tarde = Math.max(0, (hora - 16.5) / 4) // the evening gets into everything
    if (tarde) { c.globalCompositeOperation = 'multiply'; c.fillStyle = mesturar('#FFFFFF', L.horizonte, Math.min(0.55, tarde)); c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over' }

    // the ghamusino
    const px = ax, py = chanY(px) + 1, k = H * (mob ? 0.12 : 0.145)
    c.save(); c.translate(px, py); c.scale(k, k)
    c.fillStyle = 'rgba(15,20,18,.35)'; c.beginPath(); c.ellipse(0, 0.01, 0.46, 0.035, 0, 0, 7); c.fill()
    const inc = Math.max(-0.3, Math.min(0.3, pendChan(d) * 0.55))
    ghamusino(c, { fase, modo: anda ? 'anda' : 'queda', pend: inc, alerta: 0.9, xadeo: anda && inc > 0.12 ? 0.7 : 0, parp: t % 4.2 > 4.05 ? 1 : 0, tempo: t })
    c.restore()

    // pollen in the light, then plants right against the lens
    c.fillStyle = rgba(mesturar(L.sol, '#FFFFFF', 0.4), 0.75)
    for (const [a, b, r, f] of this.po) { const x = ((((a - d * 0.00035 * r + t * 0.006 * r) % 1) + 1) % 1) * W, y = H * (0.2 + b * 0.55) + Math.sin(t * 0.6 + f) * 10; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill() }
    const q = pxm * 2.3
    for (let i = Math.floor((d - W / q) / 420); i < (d + W / q) / 420 + 1; i++) {
      const r = ruido1(i * 9.13), x = (i * 420 + r * 200 - d) * q + ax; if (r < 0.25 || x < -W * 0.4 || x > W * 1.4) continue
      const s = this._preto(r > 0.6 ? 'fento' : 'toxo', Math.round(H * (r > 0.6 ? 0.3 : 0.24)))
      c.drawImage(s, x - s.width / 2, H - s.height * (0.52 + r * 0.12))
    }
  }
}
