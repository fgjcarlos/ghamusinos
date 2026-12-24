// The poster of the home as separate layers, back to front: { rate, fn(ctx, w, h) }. Needs cartel.js, gravado.js and gl.js.
const REG = { gorse: [-2, 1.5], coral: [2, -1], pino: [1, 2], cobalto: [-1.5, -2], noite: [-1.5, 1.5], fondo: [1.5, -1.5], outro: [0, 0] }
const MULTIPLY = { gorse: 1, coral: 1, pino: 1, cobalto: 1 }
function estampa(dest, w, h, capas, intro = 1) {
  for (let i = 0; i < capas.length; i++) {
    const c = capas[i]
    const t = rascos(w, h), tc = t.getContext('2d')
    c.pintar(tc)
    const a = Math.max(0, Math.min(1, intro * (capas.length + 1) - i))
    if (a <= 0) { devolverRascos(t); continue }
    const r = REG[c.tinta] || REG.outro
    const k = (1 - Math.min(1, intro)) * 3
    dest.save()
    dest.globalAlpha = a
    dest.globalCompositeOperation = c.modo === 'sobre' || !MULTIPLY[c.tinta] ? 'source-over' : 'multiply'
    dest.drawImage(t, r[0] * k, r[1] * k)
    dest.restore()
    devolverRascos(t)
  }
}

/* Z0 · the poster (composition in 1440x900 design units, scaled by u,v) */
const R1 = [[620, 600], [720, 592], [820, 585], [900, 540], [980, 470], [1030, 468], [1120, 330], [1180, 328], [1260, 210], [1330, 150], [1440, 185]]
const R2 = [[900, 640], [1050, 560], [1200, 500], [1320, 455], [1440, 430]]
const R3 = [[1040, 760], [1200, 700], [1330, 672], [1440, 640]]

function ry(pts, x) {
  if (x <= pts[0][0]) return pts[0][1]
  for (let i = 1; i < pts.length; i++) if (pts[i][0] >= x) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]
    return y0 + ((x - x0) / Math.max(1, x1 - x0)) * (y1 - y0)
  }
  return pts.at(-1)[1]
}
// The path zigzags below the ridge line, always on the ground: [x, y, 0..1 from near to far].
const CAMI = Array.from({ length: 17 }, (_, i) => { const x = 846 + i * 30; return [x + (i % 2 ? -14 : 14), ry(R1, x) + (i % 2 ? 62 - i * 1.6 : 20), i / 16] })
CAMI.push([1330, 153, 1])
function poligono(t, pts, w, h, u, v, bx) {
  t.beginPath()
  t.moveTo(pts[0][0] * u, pts[0][1] * v)
  for (let i = 1; i < pts.length; i++) t.lineTo(pts[i][0] * u, pts[i][1] * v)
  t.lineTo(w + 4, h + 4); t.lineTo(bx * u, h + 4)
  t.closePath()
}
function gougasSombra(t, rng, pts, u, v, desde, ancho) {
  // short parallel strokes below the ridge line, in a lighter ink of the same slope
  t.globalCompositeOperation = 'source-over'
  for (let f = 0; f < 4; f++) for (let x = desde + (f % 2) * 24; x < 1440; x += 48 / Math.max(u, 0.45)) {
    const a = ry(pts, x), b = ry(pts, x + 30)
    if (Math.abs(ry(pts, x + 60) - 2 * b + a) > 6) continue // never across a bend of the ridge
    const ang = Math.atan2((b - a) * v, 30 * u), off = 16 + f * 17
    gouga(t, x * u - Math.sin(ang) * off, a * v + Math.cos(ang) * off, 34 + rng() * 22, ang, ancho)
  }
}
const CARTAZ = [
    { rate: 0, fn(c, w, h) {
      const u = w / 1440, v = h / 900
      estampa(c, w, h, [
        { tinta: 'gorse', modo: 'sobre', pintar(t) {
          const mob = w < 700
          const sc = h * (mob ? 0.12 : 0.3)
          t.save(); t.translate(mob ? w * 0.6 : w * 0.56, (mob ? h * 0.47 : 190 * v) + sc * 0.5); t.scale(sc, sc); ASSETS.sol(t, 0.3); t.restore()
        } },
      ])
    } },
    { rate: 0.28, fn(c, w, h) {
      const u = w / 1440, v = h / 900, yH = 600 * v
      estampa(c, w, h, [
        { tinta: 'outro', modo: 'sobre', pintar(t) {
          // the Cíes: one path, three islands, cliffs to the ocean, gentle slopes to land, all on the horizon
          t.fillStyle = '#BFC5BF'
          t.save(); if (w < 700) { t.translate(0, yH * 0.55); t.scale(1, 0.45) }
          t.beginPath()
          t.moveTo(60 * u, yH)
          t.lineTo(66 * u, 566 * v); t.quadraticCurveTo(76 * u, 548 * v, 96 * u, 546 * v)
          t.quadraticCurveTo(120 * u, 545 * v, 140 * u, 556 * v); t.quadraticCurveTo(162 * u, 570 * v, 182 * u, yH)
          t.lineTo(190 * u, yH)
          t.lineTo(197 * u, 556 * v); t.quadraticCurveTo(206 * u, 532 * v, 230 * u, 528 * v)
          t.quadraticCurveTo(258 * u, 524 * v, 282 * u, 540 * v); t.quadraticCurveTo(306 * u, 560 * v, 326 * u, yH)
          t.lineTo(338 * u, yH)
          t.lineTo(345 * u, 574 * v); t.quadraticCurveTo(353 * u, 558 * v, 373 * u, 556 * v)
          t.quadraticCurveTo(393 * u, 554 * v, 408 * u, 568 * v); t.quadraticCurveTo(422 * u, 582 * v, 432 * u, yH)
          t.closePath(); t.fill(); t.restore()
        } },
        { tinta: 'cobalto', pintar(t) {
          const claro = mesturar(TINTA.cobalto, TINTA.papel, 0.24)
          t.save(); t.beginPath(); t.rect(0, yH, 780 * u, h - yH); t.clip()
          for (let b = 0; b < 4; b++) {
            const yb = yH + b * b * h * 0.02 + b * h * 0.034
            t.fillStyle = b % 2 ? claro : TINTA.cobalto
            t.beginPath(); t.moveTo(-10, yb)
            for (let x = 0; x <= w + 60; x += 70) t.quadraticCurveTo(x + 35, yb + (x / 70 % 2 ? -1 : 1) * (3 + b * 2), x + 70, yb)
            t.lineTo(w + 10, h); t.lineTo(-10, h); t.closePath(); t.fill()
          }
          const rng = semilla(12)
          t.globalCompositeOperation = 'destination-out'; t.fillStyle = '#000'
          for (let b = 0; b < 5; b++) gougas(t, rng, -20, yH + 10 + b * b * h * 0.018 + b * h * 0.032, 800 * u, 0, 96 - b * 17, 4.2 - b * 0.7, 6)
          t.restore()
        } },
      ])
    } },
    { rate: 0.52, fn(c, w, h) {
      const u = w / 1440, v = h / 900
      estampa(c, w, h, [
        { tinta: 'pino', modo: 'sobre', pintar(t) {
          poligono(t, R1, w, h, u, v, 500); t.fillStyle = '#5A7359'; t.fill()
          const rng = semilla(21)
          t.save(); poligono(t, R1, w, h, u, v, 500); t.clip()
          t.globalCompositeOperation = 'destination-out'; t.fillStyle = '#6D876B'
          gougasSombra(t, rng, R1, u, v, 1000, 3.4)
          t.restore()
        } },
        { tinta: 'pino', modo: 'sobre', pintar(t) {
          poligono(t, R2, w, h, u, v, 760); t.fillStyle = '#48614C'; t.fill()
          const rng = semilla(22)
          t.save(); poligono(t, R2, w, h, u, v, 760); t.clip()
          t.globalCompositeOperation = 'destination-out'; t.fillStyle = '#5A7359'
          gougasSombra(t, rng, R2, u, v, 1150, 4)
          t.restore()
        } },
        { tinta: 'pino', modo: 'sobre', pintar(t) {
          poligono(t, R3, w, h, u, v, 920); t.fillStyle = '#33463B'; t.fill()
          const rng = semilla(23)
          t.save(); poligono(t, R3, w, h, u, v, 920); t.clip()
          t.globalCompositeOperation = 'destination-out'; t.fillStyle = '#435A4B'
          gougasSombra(t, rng, R3, u, v, 1250, 4.6)
          t.restore()
        } },
        { tinta: 'gorse', modo: 'sobre', pintar(t) {
          // the path: yellow ribbon zigzagging up the clearings, thin far, thick near
          t.strokeStyle = TINTA.gorse; t.lineCap = 'round'; t.lineJoin = 'round'
          const m = (a, b) => [((a[0] + b[0]) / 2) * u, ((a[1] + b[1]) / 2) * v]
          for (let i = 1; i < CAMI.length - 1; i++) { // curves through the midpoints
            t.lineWidth = 7.5 - 4 * (i / CAMI.length)
            t.beginPath(); t.moveTo(...m(CAMI[i - 1], CAMI[i])); t.quadraticCurveTo(CAMI[i][0] * u, CAMI[i][1] * v, ...m(CAMI[i], CAMI[i + 1])); t.stroke()
          }
        } },
        { tinta: 'outro', modo: 'sobre', pintar(t) {
          // forest: two woods with clearings, bases on the ridge surface, bigger towards the front
          const rng = semilla(44)
          const bos = (pts, x0, x1, n, a0, a1) => {
            for (let i = 0; i < n; i++) {
              const x = x0 + rng() * (x1 - x0)
              const alto = (a0 + rng() * (a1 - a0)) * v
              const y = ry(pts, x) * v + 4
              const g = rng() < 0.16 ? GSEL.arbore(alto, { xiro: rng() * 6, picado: 0.25 }) : GSEL.pino(alto, { xiro: rng() * 6, picado: 0.25 })
              g.debuxar(t, x * u, y)
            }
          }
          bos(R1, 840, 1010, 9, 60, 92)
          bos(R1, 1040, 1250, 10, 62, 96)
          bos(R2, 950, 1180, 9, 80, 118)
          bos(R2, 1240, 1430, 8, 84, 122)
          bos(R3, 1080, 1420, 12, 110, 150)
        } },
      ])
    } },
    { rate: 0.68, fn(c, w, h) {
      const u = w / 1440, v = h / 900
      estampa(c, w, h, [
        { tinta: 'outro', modo: 'sobre', pintar(t) {
          // Monterreal: a pile of rocks in the sea with the wall on top
          const mob = w < 700, k = mob ? 0.62 : 1
          const X = (x) => (mob ? 128 + (x - 560) * 0.6 : x * u)
          t.fillStyle = TINTA.papel
          for (const [x, y, l] of [[455, 668, 70], [520, 678, 90], [600, 680, 60]]) gouga(t, X(x), y * v, l * k, 0, 5)
          GSEL.penaEscura(72 * v * k, { xiro: 2.4, picado: 0.25 }).debuxar(t, X(610), 660 * v)
          GSEL.penaEscura(66 * v * k, { xiro: 0.4, picado: 0.25 }).debuxar(t, X(505), 666 * v)
          GSEL.penaEscura(78 * v * k, { xiro: 1.3, picado: 0.25 }).debuxar(t, X(560), 672 * v)
          GSEL.muro(40 * v * k, { xiro: 0.15, picado: 0.22 }).debuxar(t, X(618), 626 * v)
          GSEL.muro(40 * v * k, { xiro: 0.15, picado: 0.22 }).debuxar(t, X(560), 624 * v)
          GSEL.torre(62 * v * k, { xiro: 0.5, picado: 0.22 }).debuxar(t, X(510), 632 * v)
        } },
        { tinta: 'outro', modo: 'sobre', pintar(t) {
          // village: three rows, shared walls, sorted back to front
          const rng = semilla(66)
          const mob = w < 700
          const filas = mob ? [[588, 2], [614, 3], [644, 2]] : [[588, 5], [612, 6], [640, 5]]
          const casas = []
          filas.forEach(([y, n], fi) => {
            for (let i = 0; i < n; i++) casas.push({ x: mob ? 700 + fi % 2 * -70 + i * 190 : 672 + i * (240 / n) + rng() * 14, y: y + (rng() - 0.5) * 6, a: (58 + fi * 10 + rng() * 8) * (mob ? 0.8 : 1), xi: i % 2 ? 2.1 : 0.5 })
          })
          casas.sort((a, b) => a.y - b.y)
          for (const ca of casas) GSEL.casa(ca.a * v, { xiro: ca.xi, picado: 0.3 }).debuxar(t, ca.x * u, ca.y * v)
          // pier from the shore into the bay, with a boat moored on each side
          if (!mob) {
            t.fillStyle = '#BFC5BF'
            t.beginPath(); t.moveTo(470 * u, 716 * v); t.lineTo(604 * u, 698 * v); t.lineTo(612 * u, 710 * v); t.lineTo(476 * u, 729 * v); t.closePath(); t.fill()
            t.fillStyle = '#838D88'
            t.beginPath(); t.moveTo(476 * u, 729 * v); t.lineTo(612 * u, 710 * v); t.lineTo(612 * u, 720 * v); t.lineTo(476 * u, 741 * v); t.closePath(); t.fill()
            GSEL.dorna(52 * v, { xiro: 0.6, picado: 0.2 }).debuxar(t, 500 * u, 764 * v)
          }
        } },
        { tinta: 'outro', modo: 'sobre', pintar(t) {
          GSEL.dorna(120 * v, { xiro: 0.7, picado: 0.18 }).debuxar(t, w < 700 ? 60 : 180 * u, 760 * v)
          GSEL.dorna(80 * v, { xiro: 2.5, picado: 0.18 }).debuxar(t, w < 700 ? 112 : 385 * u, w < 700 ? 716 * v : 690 * v)
          GSEL.dorna(42 * v, { xiro: 1.2, picado: 0.2 }).debuxar(t, 300 * u, 640 * v)
        } },
      ])
    } },
    { rate: 1, fn(c, w, h) {
      const u = w / 1440, v = h / 900
      estampa(c, w, h, [
        { tinta: 'fondo', modo: 'sobre', pintar(t) {
          t.beginPath()
          t.moveTo(0, h); t.lineTo(0, h * 0.94)
          t.quadraticCurveTo(w * 0.3, h * 0.89, w * 0.6, h * 0.93)
          t.quadraticCurveTo(w * 0.85, h * 0.97, w, h * 0.92)
          t.lineTo(w, h); t.closePath()
          t.fillStyle = MESTURA.noite; t.fill()
        } },
        { tinta: 'outro', modo: 'sobre', pintar(t) {
          // left corner: gorse with many small flowers and smooth ferns
          t.save(); t.translate(w * 0.045, h * 0.985); t.scale(h * 0.2, h * 0.2); ASSETS.toxo(t); t.restore()
          t.save(); t.translate(w * 0.15, h * 1.0); t.scale(h * 0.18, h * 0.18); ASSETS.fento(t); t.restore()
          // right corner: boulders with flowering gorse between; back boulder first
          if (w < 700) return
          GSEL.penaEscura(120 * v, { xiro: 0.9, picado: 0.3 }).debuxar(t, 1130 * u, 890 * v)
          t.save(); t.translate(1200 * u, 896 * v); t.scale(h * 0.13, h * 0.13); ASSETS.toxo(t); t.restore()
        } },
      ])
    } },
  ]
