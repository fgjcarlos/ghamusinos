// Direction C "Cartel": shared ink palette, seeded random, gouge texture, the printed
// stamp pipeline, drawn assets (unit space: feet at (0,0), body up to y = -1, facing right),
// the smoothed ground from the real profile, and the articulated ghamusino.
// Assets fill themselves; assets that cut (destination-out) must render isolated, so the
// page composes them through the stamp cache (selo/estampa) and never straight on a shared canvas.

const TINTA = { cobalto: '#1C3FAA', gorse: '#FFC91F', pino: '#0F6B4F', coral: '#FF6B4A', papel: '#F4F7FA' }
// Precomputed overprints (multiply of two inks) and useful mixes.
const MESTURA = {
  fondo: '#1c3215',     // cobalt x gorse: deep green
  laranxa: '#ff5409',   // coral x gorse
  noite: '#021a35',     // pine x cobalt: darkest ground ink
  pinoFondo: '#0f540a', // pine x gorse
  sombra: '#1c1a31',    // cobalt x coral
}
function mesturar(a, b, t) {
  const p = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
  const [r1, g1, b1] = p(a), [r2, g2, b2] = p(b)
  const c = (x, y) => Math.round(x + (y - x) * t).toString(16).padStart(2, '0')
  return `#${c(r1, r2)}${c(g1, g2)}${c(b1, b2)}`
}
// Tints used as skies, mist and stone (mixes inside the five inks).
const CEO = {
  pedra: mesturar(TINTA.papel, TINTA.cobalto, 0.16),   // cool pale stone
  pedraSombra: mesturar(TINTA.papel, TINTA.cobalto, 0.34),
  brétema: mesturar(TINTA.papel, TINTA.cobalto, 0.1),
  solPosto: mesturar(TINTA.papel, TINTA.coral, 0.3),
}

/** Seeded random in 0..1 (mulberry32). Same seed, same sequence: props never flicker. */
function semilla(n) {
  let a = n >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ---- gouge texture ------------------------------------------------------------------
/** One tapered gouge sliver (a crescent), filled with the current fillStyle. */
function gouga(ctx, x, y, len, ang, ancho) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang)
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(len * 0.5, -ancho, len, 0)
  ctx.quadraticCurveTo(len * 0.5, ancho * 0.4, 0, 0)
  ctx.fill()
  ctx.restore()
}
/** A rhythmic run of gouges along a direction, with seeded jitter. */
function gougas(ctx, rng, x, y, len, ang, paso, ancho, disp = 0) {
  for (let s = 0; s < len; s += paso) {
    const t = s + rng() * paso * 0.7
    if (t > len) break
    const px = x + Math.cos(ang) * t + (rng() - 0.5) * disp
    const py = y + Math.sin(ang) * t + (rng() - 0.5) * disp
    gouga(ctx, px, py, ancho * (2.6 + rng() * 2.4), ang + (rng() - 0.5) * 0.3, ancho * (0.7 + rng() * 0.6))
  }
}
/** Fill a shape then cut gouges out of it. Runs inside an isolated canvas (destination-out). */
function tintaRecortada(ctx, construir, cor, rng, cortes) {
  ctx.save()
  construir(ctx)
  ctx.fillStyle = cor
  ctx.fill()
  ctx.clip()
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fillStyle = '#000'
  cortes(ctx, rng)
  ctx.restore()
  ctx.globalCompositeOperation = 'source-over'
}

// ---- stamp cache ----------------------------------------------------------------------
// Isolated pre-rendered artwork. Keys are size-bucketed so scrubbing reuses the same stamp.
const _selos = new Map()
function _rascos(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c
}
const _pool = []
function rascos(w, h) {
  for (let i = 0; i < _pool.length; i++) if (_pool[i].width === w && _pool[i].height === h) return _pool.splice(i, 1)[0]
  return _rascos(w, h)
}
function devolverRascos(c) { c.getContext('2d').clearRect(0, 0, c.width, c.height); if (_pool.length < 6) _pool.push(c) }
/** A cached stamp: asset drawn isolated at natural height `alto` (bucketed to 8 px), `aspect` = width/height. */
function selo(nome, alto, aspect, pintar) {
  alto = Math.max(16, Math.round(alto / 8) * 8)
  const clave = `${nome}@${alto}`
  let s = _selos.get(clave)
  if (s) return s
  const w = Math.max(8, Math.round(alto * aspect)), h = alto
  const c = _rascos(w, h), ctx = c.getContext('2d')
  ctx.translate(w / 2, h - 1)
  ctx.scale(h * 0.97, h * 0.97)
  pintar(ctx)
  s = { c, w, h }
  _selos.set(clave, s)
  if (_selos.size > 260) _selos.delete(_selos.keys().next().value)
  return s
}
/** Blit a stamp with its feet at (x, y) and the given pixel height. flip mirrors it. */
function ponSelo(ctx, s, x, y, alto, flip = false, alpha = 1, rot = 0) {
  const e = alto / s.h
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.translate(x, y)
  if (rot) ctx.rotate(rot)
  if (flip) ctx.scale(-1, 1)
  ctx.drawImage(s.c, (-s.w / 2) * e, -(s.h - 1) * e, s.w * e, s.h * e)
  ctx.restore()
}

// ---- the assets -----------------------------------------------------------------------
// Every asset: feet/baseline at (0,0), up to y = -1, facing right, inks from TINTA/MESTURA.
const ASSETS = {}

ASSETS.pino = (ctx) => {
  // Stone pine: slim leaning trunk, three asymmetric umbrella lobes.
  ctx.fillStyle = MESTURA.sombra
  ctx.beginPath()
  ctx.moveTo(-0.045, 0); ctx.quadraticCurveTo(-0.055, -0.28, -0.03, -0.56)
  ctx.lineTo(0.02, -0.56); ctx.quadraticCurveTo(0.045, -0.28, 0.05, 0)
  ctx.closePath(); ctx.fill()
  // Low right lobe, darker, behind.
  ctx.fillStyle = MESTURA.pinoFondo
  ctx.beginPath()
  ctx.moveTo(0.0, -0.5)
  ctx.quadraticCurveTo(0.1, -0.68, 0.3, -0.66)
  ctx.quadraticCurveTo(0.5, -0.62, 0.5, -0.5)
  ctx.quadraticCurveTo(0.3, -0.44, 0.08, -0.46)
  ctx.closePath(); ctx.fill()
  // Big left lobe.
  ctx.fillStyle = TINTA.pino
  ctx.beginPath()
  ctx.moveTo(-0.48, -0.56)
  ctx.quadraticCurveTo(-0.44, -0.78, -0.16, -0.8)
  ctx.quadraticCurveTo(0.08, -0.82, 0.16, -0.66)
  ctx.quadraticCurveTo(0.18, -0.56, 0.1, -0.52)
  ctx.quadraticCurveTo(-0.2, -0.48, -0.48, -0.56)
  ctx.closePath(); ctx.fill()
  // Top lobe, offset right.
  ctx.beginPath()
  ctx.moveTo(-0.12, -0.72)
  ctx.quadraticCurveTo(-0.06, -0.94, 0.16, -0.98)
  ctx.quadraticCurveTo(0.36, -1.0, 0.4, -0.84)
  ctx.quadraticCurveTo(0.42, -0.74, 0.3, -0.7)
  ctx.quadraticCurveTo(0.08, -0.66, -0.12, -0.72)
  ctx.closePath(); ctx.fill()
  // Needle gouges cut down through the lobes, following the domes.
  const rng = semilla(11)
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(-0.5, -0.5); ctx.quadraticCurveTo(-0.46, -0.8, -0.16, -0.82)
  ctx.quadraticCurveTo(0.1, -0.86, 0.18, -0.66); ctx.quadraticCurveTo(0.1, -0.96, 0.16, -1.0)
  ctx.quadraticCurveTo(0.38, -1.02, 0.42, -0.84); ctx.quadraticCurveTo(0.52, -0.6, 0.5, -0.48)
  ctx.quadraticCurveTo(0.0, -0.42, -0.5, -0.5)
  ctx.clip()
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fillStyle = '#000'
  for (let i = 0; i < 14; i++) {
    const x = -0.44 + rng() * 0.9, y = -0.52 - rng() * 0.4
    gouga(ctx, x, y, 0.09 + rng() * 0.09, -Math.PI / 2 + (rng() - 0.5) * 0.7, 0.02 + rng() * 0.012)
  }
  ctx.restore()
  ctx.globalCompositeOperation = 'source-over'
}

ASSETS.eucalipto = (ctx) => {
  // Pale peeling trunk, S-curved, with horizontal bark gouges.
  ctx.fillStyle = CEO.pedra
  ctx.beginPath()
  ctx.moveTo(-0.03, 0)
  ctx.bezierCurveTo(-0.01, -0.3, 0.06, -0.55, 0.015, -0.78)
  ctx.lineTo(0.05, -0.8)
  ctx.bezierCurveTo(0.1, -0.55, 0.04, -0.3, 0.045, 0)
  ctx.closePath(); ctx.fill()
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(-0.03, 0)
  ctx.bezierCurveTo(-0.01, -0.3, 0.06, -0.55, 0.015, -0.78)
  ctx.lineTo(0.05, -0.8)
  ctx.bezierCurveTo(0.1, -0.55, 0.04, -0.3, 0.045, 0)
  ctx.clip()
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fillStyle = '#000'
  const rng = semilla(23)
  for (let i = 0; i < 7; i++) gouga(ctx, -0.03 + rng() * 0.07, -0.08 - i * 0.1 - rng() * 0.04, 0.06 + rng() * 0.04, 0.15, 0.012)
  ctx.restore(); ctx.globalCompositeOperation = 'source-over'
  // Crown: two loose leaf masses offset to the right, with hanging tips.
  ctx.fillStyle = MESTURA.pinoFondo
  ctx.beginPath(); ctx.ellipse(-0.02, -0.82, 0.14, 0.09, -0.25, 0, 7); ctx.fill()
  ctx.fillStyle = TINTA.pino
  ctx.beginPath(); ctx.ellipse(0.12, -0.9, 0.16, 0.1, 0.2, 0, 7); ctx.fill()
  ctx.beginPath(); ctx.ellipse(0.0, -0.97, 0.11, 0.075, -0.1, 0, 7); ctx.fill()
  const punta = (bx, by, lon) => {
    ctx.beginPath()
    ctx.moveTo(bx - 0.03, by)
    ctx.quadraticCurveTo(bx - 0.035, by + lon * 0.6, bx, by + lon)
    ctx.quadraticCurveTo(bx + 0.035, by + lon * 0.6, bx + 0.03, by)
    ctx.closePath(); ctx.fill()
  }
  ctx.fillStyle = TINTA.pino
  punta(-0.1, -0.8, 0.2); punta(0.06, -0.84, 0.24); punta(0.2, -0.86, 0.18)
  ctx.fillStyle = MESTURA.pinoFondo
  punta(-0.02, -0.78, 0.15); punta(0.14, -0.82, 0.14)
}

ASSETS.toxo = (ctx) => {
  // Spiky gorse dome, flowering: green base with a ragged skirt (no straight cuts), gorse flowers.
  const rng = semilla(31)
  ctx.fillStyle = TINTA.pino
  ctx.beginPath()
  ctx.moveTo(-0.46, -0.04)
  const picos = 9
  for (let i = 0; i <= picos; i++) {
    const t = i / picos, x = -0.46 + t * 0.92
    const y = -0.3 - 0.16 * Math.sin(Math.PI * t)
    ctx.lineTo(x - 0.02, y)
    if (i < picos) ctx.lineTo(x + 0.025, y - 0.07 - rng() * 0.05)
  }
  ctx.lineTo(0.46, -0.04)
  // ragged skirt: grass and twigs below the baseline so the stamp never shows a straight bottom
  const saia = [0.42, 0.3, 0.34, 0.18, 0.24, 0.06, 0.14, -0.04, 0.08, -0.16, 0.02, -0.3, -0.08, -0.42]
  saia.forEach((x, i) => {
    ctx.lineTo(x + 0.04, i % 2 ? 0.05 + (i % 3) * 0.02 : -0.02)
  })
  ctx.closePath(); ctx.fill()
  ctx.save(); ctx.clip()
  ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'
  for (let i = 0; i < 6; i++) gouga(ctx, -0.4 + rng() * 0.8, -0.05 - rng() * 0.2, 0.08, 0.2 + rng() * 0.4, 0.014)
  ctx.restore(); ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = TINTA.gorse
  for (let i = 0; i < 34; i++) {
    const t = rng(), x = -0.44 + t * 0.88
    const y = -0.26 - 0.16 * Math.sin(Math.PI * t) - rng() * 0.1
    ctx.beginPath(); ctx.arc(x, y, 0.008 + rng() * 0.011, 0, 7); ctx.fill()
  }
}

ASSETS.fento = (ctx) => {
  // Fern: smooth curved blades, no stepped edges.
  const fronde = (ang, len, ancho, cor) => {
    ctx.save(); ctx.rotate(ang)
    ctx.fillStyle = cor
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(len * 0.45, -ancho, len * 0.92, len * 0.22 - ancho * 0.2)
    ctx.quadraticCurveTo(len * 0.5, len * 0.16, 0, 0.012)
    ctx.closePath(); ctx.fill()
    ctx.restore()
  }
  fronde(-2.55, 0.85, 0.1, MESTURA.pinoFondo)
  fronde(-0.55, 0.9, 0.1, MESTURA.pinoFondo)
  fronde(-2.15, 0.95, 0.11, TINTA.pino)
  fronde(-0.95, 1.0, 0.11, TINTA.pino)
  fronde(-1.57, 1.05, 0.12, TINTA.pino)
  fronde(-1.85, 0.8, 0.09, TINTA.pino)
  fronde(-1.25, 0.82, 0.09, TINTA.pino)
}

ASSETS.herba = (ctx) => {
  const rng = semilla(41)
  ctx.fillStyle = TINTA.pino
  for (let i = 0; i < 11; i++) {
    const t = i / 10
    const ang = -Math.PI / 2 + (t - 0.5) * 1.7 + (rng() - 0.5) * 0.2
    gouga(ctx, (rng() - 0.5) * 0.08, 0, 0.4 + rng() * 0.5, ang, 0.022)
  }
}

ASSETS.dorna = (ctx) => {
  // Fishing boat: coral hull, paper sail, dark mast. Facing right.
  ctx.fillStyle = MESTURA.sombra
  ctx.fillRect(-0.02, -0.86, 0.035, 0.72)
  ctx.fillStyle = TINTA.papel
  ctx.beginPath()
  ctx.moveTo(0.03, -0.86)
  ctx.quadraticCurveTo(0.42, -0.52, 0.5, -0.12)
  ctx.lineTo(0.03, -0.18)
  ctx.closePath(); ctx.fill()
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(0.03, -0.86); ctx.quadraticCurveTo(0.42, -0.52, 0.5, -0.12); ctx.lineTo(0.03, -0.18); ctx.closePath()
  ctx.clip(); ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'
  gouga(ctx, 0.08, -0.32, 0.34, -0.55, 0.022)
  gouga(ctx, 0.06, -0.52, 0.26, -0.55, 0.017)
  ctx.restore(); ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = TINTA.coral
  ctx.beginPath()
  ctx.moveTo(-0.5, -0.22)
  ctx.quadraticCurveTo(-0.44, -0.04, -0.26, 0)
  ctx.lineTo(0.3, 0)
  ctx.quadraticCurveTo(0.46, -0.04, 0.52, -0.26)
  ctx.lineTo(0.45, -0.26)
  ctx.quadraticCurveTo(0.4, -0.1, 0.28, -0.08)
  ctx.lineTo(-0.26, -0.08)
  ctx.quadraticCurveTo(-0.38, -0.1, -0.43, -0.22)
  ctx.closePath(); ctx.fill()
}

ASSETS.gavota = (ctx, cor = TINTA.papel) => {
  ctx.fillStyle = cor
  ctx.beginPath()
  ctx.moveTo(-0.5, -0.04)
  ctx.quadraticCurveTo(-0.28, -0.34, -0.04, -0.1)
  ctx.lineTo(0.04, -0.1)
  ctx.quadraticCurveTo(0.28, -0.34, 0.5, -0.04)
  ctx.quadraticCurveTo(0.28, -0.17, 0.05, -0.04)
  ctx.lineTo(-0.05, -0.04)
  ctx.quadraticCurveTo(-0.28, -0.17, -0.5, -0.04)
  ctx.closePath(); ctx.fill()
}

ASSETS.casa = (ctx) => {
  // Harbour house: cobalt walls, coral roof, gorse-lit windows.
  ctx.fillStyle = TINTA.cobalto
  ctx.beginPath(); ctx.rect(-0.4, -0.5, 0.8, 0.5); ctx.fill()
  ctx.fillStyle = TINTA.coral
  ctx.beginPath()
  ctx.moveTo(-0.5, -0.48); ctx.lineTo(0, -0.82); ctx.lineTo(0.5, -0.48)
  ctx.closePath(); ctx.fill()
  ctx.fillStyle = MESTURA.sombra
  ctx.beginPath(); ctx.rect(0.2, -0.84, 0.08, 0.22); ctx.fill()
  ctx.fillStyle = TINTA.gorse
  ctx.beginPath(); ctx.rect(-0.22, -0.4, 0.12, 0.14); ctx.rect(0.1, -0.4, 0.12, 0.14); ctx.fill()
  ctx.fillStyle = MESTURA.sombra
  ctx.beginPath(); ctx.rect(-0.07, -0.24, 0.14, 0.24); ctx.fill()
}

ASSETS.muralla = (ctx) => {
  // Monterreal: pale stone wall with merlons and a taller tower on the right.
  const rng = semilla(53)
  const pedra = CEO.pedraSombra
  ctx.fillStyle = pedra
  ctx.beginPath()
  ctx.moveTo(-0.5, 0); ctx.lineTo(-0.5, -0.32)
  for (let x = -0.5; x < 0.16; x += 0.13) {
    ctx.lineTo(x, -0.46); ctx.lineTo(x + 0.08, -0.46); ctx.lineTo(x + 0.08, -0.32)
    ctx.lineTo(x + 0.13, -0.32)
  }
  ctx.lineTo(0.2, -0.32); ctx.lineTo(0.2, 0)
  ctx.closePath(); ctx.fill()
  // Tower.
  ctx.beginPath()
  ctx.moveTo(0.16, 0); ctx.lineTo(0.16, -0.66)
  ctx.lineTo(0.16, -0.8); ctx.lineTo(0.24, -0.8); ctx.lineTo(0.24, -0.66)
  ctx.lineTo(0.31, -0.66); ctx.lineTo(0.31, -0.84); ctx.lineTo(0.39, -0.84); ctx.lineTo(0.39, -0.66)
  ctx.lineTo(0.46, -0.66); ctx.lineTo(0.46, -0.8); ctx.lineTo(0.52, -0.8); ctx.lineTo(0.52, 0)
  ctx.closePath(); ctx.fill()
  // Stone gouges and the arrow-slit shadow.
  ctx.save()
  ctx.beginPath(); ctx.rect(-0.5, -0.8, 1.0, 0.8); ctx.clip()
  ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'
  for (let i = 0; i < 10; i++) gouga(ctx, -0.48 + rng() * 0.9, -0.06 - rng() * 0.5, 0.08, 0.1, 0.012)
  ctx.restore(); ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = TINTA.cobalto
  ctx.beginPath(); ctx.rect(0.3, -0.52, 0.05, 0.16); ctx.fill()
}

ASSETS.cies = (ctx, cor) => {
  // The three Cíes: low, long, uneven, joined by shallow saddles; both ends taper into the sea.
  ctx.fillStyle = cor || CEO.pedraSombra
  ctx.beginPath()
  ctx.moveTo(-0.1, 0)
  ctx.quadraticCurveTo(-0.02, -0.06, 0.06, -0.1)
  ctx.quadraticCurveTo(0.14, -0.2, 0.24, -0.22)
  ctx.quadraticCurveTo(0.32, -0.2, 0.36, -0.1)
  ctx.quadraticCurveTo(0.4, -0.04, 0.46, -0.05)
  ctx.quadraticCurveTo(0.52, -0.12, 0.6, -0.24)
  ctx.quadraticCurveTo(0.68, -0.34, 0.76, -0.3)
  ctx.quadraticCurveTo(0.82, -0.26, 0.86, -0.14)
  ctx.quadraticCurveTo(0.9, -0.06, 0.96, -0.07)
  ctx.quadraticCurveTo(1.02, -0.14, 1.08, -0.16)
  ctx.quadraticCurveTo(1.14, -0.14, 1.18, -0.06)
  ctx.quadraticCurveTo(1.22, -0.02, 1.28, 0)
  ctx.closePath(); ctx.fill()
  const rng = semilla(17)
  ctx.save(); ctx.clip()
  ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'
  gougas(ctx, rng, 0, -0.06, 1.2, 0, 0.16, 0.016, 0.05)
  ctx.restore(); ctx.globalCompositeOperation = 'source-over'
}

ASSETS.virxe = (ctx) => {
  // Virxe da Rocha: robed woman on piled granite boulders above the sea.
  const rng = semilla(67)
  // piled round boulders
  ctx.fillStyle = mesturar(TINTA.papel, TINTA.cobalto, 0.62)
  const bloco = (x, y, r) => { ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.66, 0, 0, 7); ctx.fill() }
  bloco(-0.32, -0.06, 0.26); bloco(0.04, -0.04, 0.32); bloco(0.36, -0.07, 0.22)
  bloco(-0.12, -0.18, 0.19); bloco(0.2, -0.17, 0.17)
  ctx.save()
  ctx.beginPath(); ctx.rect(-0.55, -0.4, 1.1, 0.4); ctx.clip()
  ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'
  for (let i = 0; i < 8; i++) gouga(ctx, -0.5 + rng(), -rng() * 0.3, 0.1, 0.15, 0.016)
  ctx.restore(); ctx.globalCompositeOperation = 'source-over'
  // robe with vertical folds
  ctx.fillStyle = TINTA.papel
  ctx.beginPath()
  ctx.moveTo(-0.17, -0.18)
  ctx.quadraticCurveTo(-0.15, -0.5, -0.11, -0.66)
  ctx.quadraticCurveTo(-0.1, -0.72, -0.06, -0.74)
  ctx.lineTo(0.06, -0.74)
  ctx.quadraticCurveTo(0.1, -0.72, 0.11, -0.66)
  ctx.quadraticCurveTo(0.15, -0.5, 0.17, -0.18)
  ctx.quadraticCurveTo(0, -0.13, -0.17, -0.18)
  ctx.closePath(); ctx.fill()
  // veil and head
  ctx.beginPath()
  ctx.moveTo(-0.09, -0.7)
  ctx.quadraticCurveTo(-0.11, -0.86, 0, -0.9)
  ctx.quadraticCurveTo(0.11, -0.86, 0.09, -0.7)
  ctx.quadraticCurveTo(0, -0.66, -0.09, -0.7)
  ctx.closePath(); ctx.fill()
  // face in shade
  ctx.fillStyle = MESTURA.sombra
  ctx.beginPath(); ctx.ellipse(0.014, -0.8, 0.03, 0.04, 0, 0, 7); ctx.fill()
  // crown
  ctx.fillStyle = TINTA.gorse
  ctx.beginPath()
  ctx.moveTo(-0.055, -0.885)
  for (let i = 0; i < 4; i++) { ctx.lineTo(-0.04 + i * 0.028, -0.94); ctx.lineTo(-0.026 + i * 0.028, -0.885) }
  ctx.closePath(); ctx.fill()
  // arm bent to the chest
  ctx.fillStyle = TINTA.papel
  ctx.beginPath()
  ctx.moveTo(-0.1, -0.62)
  ctx.quadraticCurveTo(-0.06, -0.56, -0.01, -0.56)
  ctx.quadraticCurveTo(-0.05, -0.5, -0.1, -0.52)
  ctx.closePath(); ctx.fill()
  // other arm down at her side, holding a small boat at chest height
  ctx.beginPath()
  ctx.moveTo(0.09, -0.62)
  ctx.quadraticCurveTo(0.14, -0.58, 0.16, -0.52)
  ctx.lineTo(0.12, -0.5)
  ctx.quadraticCurveTo(0.1, -0.56, 0.06, -0.58)
  ctx.closePath(); ctx.fill()
  // the boat: a deep hull with a raised prow at her side, chest height
  ctx.beginPath()
  ctx.moveTo(0.13, -0.56)
  ctx.quadraticCurveTo(0.22, -0.44, 0.34, -0.54)
  ctx.lineTo(0.37, -0.62)
  ctx.lineTo(0.34, -0.6)
  ctx.quadraticCurveTo(0.24, -0.52, 0.16, -0.6)
  ctx.closePath(); ctx.fill()
  ctx.fillStyle = MESTURA.sombra
  ctx.beginPath(); ctx.moveTo(0.15, -0.565); ctx.quadraticCurveTo(0.24, -0.5, 0.33, -0.565); ctx.lineTo(0.33, -0.585); ctx.quadraticCurveTo(0.24, -0.52, 0.15, -0.585); ctx.closePath(); ctx.fill()
  // one overprint shade down the right side
  ctx.fillStyle = TINTA.cobalto
  ctx.globalAlpha = 0.35
  ctx.beginPath()
  ctx.moveTo(0.06, -0.18)
  ctx.quadraticCurveTo(0.1, -0.45, 0.07, -0.7)
  ctx.lineTo(0.11, -0.66)
  ctx.quadraticCurveTo(0.15, -0.5, 0.17, -0.18)
  ctx.quadraticCurveTo(0.11, -0.15, 0.06, -0.18)
  ctx.closePath(); ctx.fill()
  ctx.globalAlpha = 1
  // fold gouges cut in the robe
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(-0.17, -0.18); ctx.quadraticCurveTo(-0.15, -0.5, -0.11, -0.66); ctx.lineTo(0.11, -0.66)
  ctx.quadraticCurveTo(0.15, -0.5, 0.17, -0.18); ctx.quadraticCurveTo(0, -0.13, -0.17, -0.18)
  ctx.clip()
  ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'
  for (let i = 0; i < 5; i++) gouga(ctx, -0.1 + i * 0.05, -0.2 - (i % 2) * 0.06, 0.3 + (i % 3) * 0.08, -Math.PI / 2 + (i - 2) * 0.06, 0.012)
  ctx.restore(); ctx.globalCompositeOperation = 'source-over'
}

ASSETS.rocaGravada = (ctx) => {
  // Outeiro dos Lameiros: wide dark slab, engravings cut light out of the ink.
  const rng = semilla(71)
  const cara = (c) => {
    c.beginPath()
    c.moveTo(-0.62, 0)
    c.quadraticCurveTo(-0.6, -0.3, -0.44, -0.42)
    c.quadraticCurveTo(-0.1, -0.52, 0.24, -0.48)
    c.quadraticCurveTo(0.52, -0.44, 0.6, -0.26)
    c.quadraticCurveTo(0.64, -0.12, 0.62, 0)
    c.closePath()
  }
  ctx.fillStyle = MESTURA.noite
  cara(ctx); ctx.fill()
  ctx.save(); cara(ctx); ctx.clip()
  ctx.globalCompositeOperation = 'destination-out'
  ctx.strokeStyle = '#000'; ctx.fillStyle = '#000'
  // one quadruped, bronze-age line style, facing right
  const cuad = (x, y, e, cornos) => {
    ctx.lineWidth = 0.021 * e
    ctx.beginPath()
    ctx.moveTo(x - 0.09 * e, y - 0.06 * e); ctx.lineTo(x + 0.07 * e, y - 0.07 * e)   // back
    ctx.moveTo(x - 0.07 * e, y - 0.06 * e); ctx.lineTo(x - 0.08 * e, y)             // legs
    ctx.moveTo(x - 0.02 * e, y - 0.06 * e); ctx.lineTo(x - 0.02 * e, y)
    ctx.moveTo(x + 0.04 * e, y - 0.07 * e); ctx.lineTo(x + 0.04 * e, y)
    ctx.moveTo(x + 0.07 * e, y - 0.07 * e); ctx.lineTo(x + 0.09 * e, y)
    ctx.moveTo(x + 0.07 * e, y - 0.07 * e); ctx.quadraticCurveTo(x + 0.12 * e, y - 0.1 * e, x + 0.13 * e, y - 0.14 * e) // neck
    if (cornos) {
      ctx.moveTo(x + 0.12 * e, y - 0.13 * e); ctx.lineTo(x + 0.16 * e, y - 0.2 * e)
      ctx.moveTo(x + 0.13 * e, y - 0.14 * e); ctx.lineTo(x + 0.19 * e, y - 0.18 * e)
    }
    ctx.stroke()
  }
  // a procession of eleven, different sizes, all moving right
  const filas = [[-0.3, 1.2, 1], [-0.02, 1.5, 1], [0.3, 1.1, 0], [-0.42, 0.9, 0], [0.12, 0.8, 1]]
  filas.forEach(([x, e, co], i) => cuad(x, -0.14 - (i % 2) * 0.05, e, co))
  ;[[-0.5, 0.8, 0], [0.44, 0.9, 1], [-0.16, 0.7, 0], [0.02, 1.0, 1], [-0.3, 0.75, 1], [0.24, 0.85, 0]].forEach(([x, e, co], i) => cuad(x, -0.3 + (i % 3) * 0.03, e, co))
  // two circle groups with cup marks
  const aneis = (cx, cy, rs) => {
    for (const r of rs) { ctx.beginPath(); ctx.arc(cx, cy, r, 0.3, 6.0); ctx.lineWidth = 0.022; ctx.stroke() }
    ctx.beginPath(); ctx.arc(cx, cy, 0.024, 0, 7); ctx.fill()
  }
  aneis(-0.36, -0.32, [0.05, 0.09])
  aneis(0.38, -0.3, [0.045, 0.08, 0.12])
  for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc(-0.55 + rng() * 1.1, -0.06 - rng() * 0.34, 0.016, 0, 7); ctx.fill() }
  ctx.restore(); ctx.globalCompositeOperation = 'source-over'
}

ASSETS.cruceiro = (ctx) => {
  // Covered wayside cross: steps, shaft, canopy roof, cross.
  const pedra = CEO.pedra
  ctx.fillStyle = CEO.pedraSombra
  ctx.beginPath(); ctx.moveTo(-0.36, 0); ctx.lineTo(-0.3, -0.09); ctx.lineTo(0.3, -0.09); ctx.lineTo(0.36, 0); ctx.closePath(); ctx.fill()
  ctx.fillStyle = CEO.pedraSombra
  ctx.beginPath(); ctx.moveTo(-0.26, -0.09); ctx.lineTo(-0.21, -0.18); ctx.lineTo(0.21, -0.18); ctx.lineTo(0.26, -0.09); ctx.closePath(); ctx.fill()
  ctx.fillStyle = pedra
  ctx.beginPath(); ctx.rect(-0.06, -0.6, 0.12, 0.42); ctx.fill()
  // Canopy: a proper gable with eaves, in the dark ink so it reads on any sky.
  ctx.fillStyle = MESTURA.sombra
  ctx.beginPath(); ctx.moveTo(-0.3, -0.58); ctx.lineTo(0, -0.84); ctx.lineTo(0.3, -0.58); ctx.lineTo(0.24, -0.58); ctx.lineTo(0, -0.78); ctx.lineTo(-0.24, -0.58); ctx.closePath(); ctx.fill()
  ctx.beginPath();
  ctx.rect(-0.04, -1.06, 0.08, 0.26)
  ctx.rect(-0.15, -0.97, 0.3, 0.07)
  ctx.fill()
}

ASSETS.fonte = (ctx) => {
  // Stone fountain: arched niche, spout, basin, a falling thread of water.
  const rng = semilla(83)
  const corpo = (c) => {
    c.beginPath()
    c.moveTo(-0.34, 0); c.lineTo(-0.34, -0.5); c.quadraticCurveTo(-0.32, -0.78, 0, -0.8)
    c.quadraticCurveTo(0.32, -0.78, 0.34, -0.5); c.lineTo(0.34, 0); c.closePath()
  }
  ctx.fillStyle = CEO.pedra
  corpo(ctx); ctx.fill()
  ctx.save(); corpo(ctx); ctx.clip()
  ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'
  ctx.beginPath(); ctx.moveTo(-0.16, -0.18); ctx.lineTo(-0.16, -0.42); ctx.arc(0, -0.42, 0.16, Math.PI, 0); ctx.lineTo(0.16, -0.18); ctx.closePath(); ctx.fill()
  for (let i = 0; i < 7; i++) gouga(ctx, -0.3 + rng() * 0.6, -0.04 - rng() * 0.7, 0.07, 0.1, 0.012)
  ctx.restore(); ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = TINTA.cobalto
  ctx.beginPath(); ctx.rect(-0.03, -0.44, 0.06, 0.06) // spout
  ctx.beginPath(); ctx.rect(-0.015, -0.4, 0.03, 0.24) // water thread
  ctx.beginPath(); ctx.ellipse(0, -0.03, 0.26, 0.06, 0, 0, 7); ctx.fill() // basin
  ctx.fillStyle = mesturar(TINTA.cobalto, TINTA.papel, 0.35)
  ctx.beginPath(); ctx.ellipse(0, -0.045, 0.2, 0.038, 0, 0, 7); ctx.fill()
}

ASSETS.farola = (ctx) => {
  ctx.fillStyle = TINTA.cobalto
  ctx.beginPath(); ctx.rect(-0.03, -0.92, 0.06, 0.92); ctx.fill()
  ctx.beginPath(); ctx.moveTo(-0.1, 0); ctx.lineTo(-0.05, -0.1); ctx.lineTo(0.05, -0.1); ctx.lineTo(0.1, 0); ctx.closePath(); ctx.fill()
  ctx.beginPath(); ctx.moveTo(0, -0.92); ctx.quadraticCurveTo(0.02, -1.0, 0.12, -1.0); ctx.lineTo(0.12, -0.95); ctx.quadraticCurveTo(0.05, -0.95, 0.035, -0.9); ctx.closePath(); ctx.fill()
  ctx.fillStyle = TINTA.gorse
  ctx.beginPath(); ctx.moveTo(0.07, -0.95); ctx.lineTo(0.17, -0.95); ctx.lineTo(0.14, -0.84); ctx.lineTo(0.1, -0.84); ctx.closePath(); ctx.fill()
}

ASSETS.troncos = (ctx) => {
  // Stacked logs beside a track: side view, coral cut ends.
  const rng = semilla(97)
  const log = (x, y, l) => {
    ctx.fillStyle = MESTURA.sombra
    ctx.beginPath(); ctx.rect(x, y - 0.11, l, 0.11); ctx.fill()
    ctx.fillStyle = TINTA.coral
    ctx.beginPath(); ctx.ellipse(x + l, y - 0.055, 0.045, 0.058, 0, 0, 7); ctx.fill()
    ctx.fillStyle = MESTURA.laranxa
    ctx.beginPath(); ctx.ellipse(x + l, y - 0.055, 0.022, 0.03, 0, 0, 7); ctx.fill()
    ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'
    gouga(ctx, x + 0.05 + rng() * l * 0.3, y - 0.075, l * 0.22, 0.04, 0.008)
    ctx.restore(); ctx.globalCompositeOperation = 'source-over'
  }
  log(-0.44, 0, 0.8); log(-0.4, -0.1, 0.78)
  log(-0.3, -0.2, 0.6)
}

ASSETS.cabalo = (ctx, cor) => {
  // Wild garrano of the Groba, facing left: stocky, thick neck, solid mane and tail.
  const tinta = cor || MESTURA.sombra
  ctx.fillStyle = tinta
  ctx.beginPath()
  ctx.moveTo(-0.36, -0.52)              // chest
  ctx.quadraticCurveTo(-0.38, -0.66, -0.24, -0.7)  // withers
  ctx.quadraticCurveTo(0.0, -0.76, 0.26, -0.7)    // back
  ctx.quadraticCurveTo(0.44, -0.66, 0.44, -0.5)   // rump
  ctx.quadraticCurveTo(0.44, -0.36, 0.32, -0.32)
  ctx.quadraticCurveTo(0.08, -0.26, -0.16, -0.3)
  ctx.quadraticCurveTo(-0.32, -0.34, -0.36, -0.52)
  ctx.closePath(); ctx.fill()
  // Thick neck rising to a real head.
  ctx.beginPath()
  ctx.moveTo(-0.3, -0.62)
  ctx.quadraticCurveTo(-0.42, -0.72, -0.48, -0.86)
  ctx.lineTo(-0.36, -0.9)
  ctx.quadraticCurveTo(-0.28, -0.74, -0.18, -0.64)
  ctx.closePath(); ctx.fill()
  ctx.beginPath() // head wedge with muzzle
  ctx.moveTo(-0.5, -0.84)
  ctx.quadraticCurveTo(-0.62, -0.86, -0.66, -0.8)
  ctx.quadraticCurveTo(-0.64, -0.74, -0.54, -0.74)
  ctx.quadraticCurveTo(-0.44, -0.74, -0.4, -0.8)
  ctx.closePath(); ctx.fill()
  ctx.beginPath(); ctx.moveTo(-0.42, -0.88); ctx.lineTo(-0.46, -0.98); ctx.lineTo(-0.36, -0.92); ctx.closePath(); ctx.fill() // ear
  // Solid mane crest down the neck.
  ctx.beginPath()
  ctx.moveTo(-0.3, -0.64)
  ctx.quadraticCurveTo(-0.4, -0.76, -0.46, -0.9)
  ctx.lineTo(-0.4, -0.92)
  ctx.quadraticCurveTo(-0.3, -0.78, -0.22, -0.68)
  ctx.closePath(); ctx.fill()
  for (let i = 0; i < 4; i++) gouga(ctx, -0.3 - i * 0.035, -0.66 - i * 0.07, 0.07, 2.4, 0.02)
  // Flowing tail.
  ctx.beginPath()
  ctx.moveTo(0.42, -0.62)
  ctx.quadraticCurveTo(0.56, -0.5, 0.54, -0.3)
  ctx.quadraticCurveTo(0.52, -0.16, 0.46, -0.1)
  ctx.quadraticCurveTo(0.48, -0.3, 0.44, -0.44)
  ctx.quadraticCurveTo(0.4, -0.54, 0.38, -0.6)
  ctx.closePath(); ctx.fill()
  // Legs, sturdier.
  ctx.strokeStyle = tinta; ctx.lineCap = 'round'
  const perna = (x0, y0, x1, y1, x2, y2, w) => {
    ctx.lineWidth = w
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
  }
  perna(-0.26, -0.42, -0.3, -0.22, -0.27, 0, 0.06)
  perna(-0.14, -0.4, -0.11, -0.2, -0.15, 0, 0.05)
  perna(0.3, -0.44, 0.35, -0.24, 0.3, 0, 0.06)
  perna(0.4, -0.42, 0.44, -0.2, 0.46, 0, 0.05)
}

ASSETS.nube = (ctx, cor) => {
  ctx.fillStyle = cor || TINTA.papel
  ctx.beginPath()
  ctx.moveTo(-0.52, -0.02)
  ctx.quadraticCurveTo(-0.3, 0.015, -0.08, -0.01)
  ctx.quadraticCurveTo(0.16, 0.02, 0.36, -0.005)
  ctx.quadraticCurveTo(0.46, 0.01, 0.52, -0.03)
  ctx.lineTo(0.5, -0.1)
  ctx.quadraticCurveTo(0.46, -0.26, 0.28, -0.22)
  ctx.quadraticCurveTo(0.24, -0.4, 0.05, -0.36)
  ctx.quadraticCurveTo(-0.02, -0.5, -0.18, -0.4)
  ctx.quadraticCurveTo(-0.36, -0.44, -0.38, -0.24)
  ctx.quadraticCurveTo(-0.54, -0.2, -0.52, -0.02)
  ctx.closePath(); ctx.fill()
  const rng = semilla(101)
  ctx.save(); ctx.clip()
  ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'
  gougas(ctx, rng, -0.46, -0.05, 0.92, 0, 0.12, 0.02, 0.06)
  ctx.restore(); ctx.globalCompositeOperation = 'source-over'
}

ASSETS.sol = (ctx, rot = 0) => {
  // Linocut sun: disc plus alternating triangular rays, centred at (0,-0.5), r = 0.28.
  const cx = 0, cy = -0.5, r = 0.28
  ctx.fillStyle = TINTA.gorse
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill()
  ctx.beginPath()
  for (let i = 0; i < 12; i++) {
    const a = rot + (i * Math.PI) / 6
    const l = i % 2 ? r * 1.5 : r * 1.28
    const w = 0.085
    ctx.moveTo(cx + Math.cos(a - w) * (r + 0.03), cy + Math.sin(a - w) * (r + 0.03))
    ctx.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l)
    ctx.lineTo(cx + Math.cos(a + w) * (r + 0.03), cy + Math.sin(a + w) * (r + 0.03))
  }
  ctx.fill()
}

ASSETS.fito = (ctx) => {
  // Summit cairn with a yellow-tipped post.
  const rng = semilla(109)
  const bloco = (y, w, h) => {
    ctx.beginPath()
    ctx.moveTo(-w / 2 - 0.02, y); ctx.lineTo(-w / 2 + 0.03, y - h); ctx.lineTo(w / 2 - 0.03, y - h); ctx.lineTo(w / 2 + 0.02, y)
    ctx.closePath()
    ctx.fillStyle = CEO.pedraSombra; ctx.fill()
    ctx.save(); ctx.clip(); ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'
    gouga(ctx, -w / 2, y - h * 0.5, w * 0.6, 0.08, 0.016); gouga(ctx, -w / 4 + rng() * 0.2, y - h * 0.75, w * 0.35, -0.1, 0.012)
    ctx.restore(); ctx.globalCompositeOperation = 'source-over'
  }
  bloco(0, 0.52, 0.13); bloco(-0.145, 0.4, 0.12); bloco(-0.28, 0.28, 0.11)
  ctx.fillStyle = MESTURA.sombra
  ctx.beginPath(); ctx.rect(-0.015, -0.74, 0.035, 0.36); ctx.fill()
  ctx.fillStyle = TINTA.gorse
  ctx.beginPath(); ctx.rect(-0.015, -0.74, 0.035, 0.15); ctx.fill()
}

ASSETS.pena = (ctx) => {
  // Granite boulder: round faces, one shaded side, gouges along the grain.
  const rng = semilla(113)
  ctx.fillStyle = CEO.pedraSombra
  ctx.beginPath()
  ctx.moveTo(-0.5, 0)
  ctx.quadraticCurveTo(-0.52, -0.24, -0.34, -0.38)
  ctx.quadraticCurveTo(-0.1, -0.52, 0.18, -0.44)
  ctx.quadraticCurveTo(0.44, -0.36, 0.5, -0.14)
  ctx.quadraticCurveTo(0.52, -0.04, 0.5, 0)
  ctx.closePath(); ctx.fill()
  ctx.save(); ctx.clip()
  ctx.fillStyle = CEO.pedra
  ctx.beginPath()
  ctx.moveTo(-0.34, -0.38); ctx.quadraticCurveTo(-0.1, -0.52, 0.18, -0.44)
  ctx.quadraticCurveTo(0.0, -0.34, -0.2, -0.3); ctx.closePath(); ctx.fill()
  ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'
  for (let i = 0; i < 7; i++) gouga(ctx, -0.44 + rng() * 0.9, -0.04 - rng() * 0.34, 0.12 + rng() * 0.1, 0.12 + (rng() - 0.5) * 0.3, 0.018)
  ctx.restore(); ctx.globalCompositeOperation = 'source-over'
}

ASSETS.chuva = (ctx, w, h, rng, cor) => {
  ctx.fillStyle = cor || mesturar(TINTA.cobalto, TINTA.papel, 0.4)
  for (let i = 0; i < 26; i++) {
    const x = rng() * w, y = rng() * h, l = 0.05 + rng() * 0.06
    gouga(ctx, x, y, l, 1.85, 0.012)
  }
}

// Wordmark symbol: ghamusino head, one path, reads at 24 px (fill-rule evenodd, eye cut out).
const SIMBOLO = 'M9.2 2.6C7.6 5 7.4 8.6 8.6 11.4C7.2 12.6 6.4 14.4 6.5 16.2C6.7 19.6 9.6 21.8 13.2 21.8C16 21.8 18.2 20.6 19.2 18.6C21 18.8 22.6 18 23.2 16.6C22.4 15.2 20.8 14.6 19.4 15C19 13 17.6 11.6 15.8 11C16.8 8 16.6 4.6 15.2 2.4C13 3.4 11.8 6.6 11.9 10.2C11.2 10.1 10.5 10.2 9.9 10.4C10.3 7.4 10.2 4.6 9.2 2.6Z M15.6 14.6A1.1 1.1 0 1 0 15.6 16.8A1.1 1.1 0 1 0 15.6 14.6Z'

// ---- the ghamusino --------------------------------------------------------------------
// Articulated quadruped facing right, feet at y = 0, ~0.95 units tall with the ears.
// o = { fase, modo: 'anda'|'corre'|'queda', pend (ground slope, + = uphill), alerta 0..1,
//       xadeo 0..1 (panting), parp 0..1 (blink), tempo (seconds, for idle breathing) }
function ikPerna(cx, cy, px, py, l1, l2, bend) {
  let dx = px - cx, dy = py - cy
  const dist = Math.min(Math.hypot(dx, dy), (l1 + l2) * 0.995) || 0.001
  dx = (dx / (Math.hypot(px - cx, py - cy) || 1)) * dist
  dy = (dy / (Math.hypot(px - cx, py - cy) || 1)) * dist
  const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist)
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a))
  const mx = cx + (dx * a) / dist, my = cy + (dy * a) / dist
  return { x: mx + (-dy / dist) * h * bend, y: my + (dx / dist) * h * bend }
}
function traxectoriaPe(fase, modo) {
  const f = ((fase % 1) + 1) % 1
  if (modo === 'corre') {
    const amp = 0.17, stance = 0.42
    if (f < stance) { const t = f / stance; return { x: amp / 2 - amp * t, y: 0, chan: true } }
    const t = (f - stance) / (1 - stance)
    return { x: -amp / 2 + amp * t, y: -0.13 * Math.sin(Math.PI * t), chan: false }
  }
  const amp = 0.115, stance = 0.62
  if (f < stance) { const t = f / stance; return { x: amp / 2 - amp * t, y: 0, chan: true } }
  const t = (f - stance) / (1 - stance)
  return { x: -amp / 2 + amp * t, y: -0.08 * Math.sin(Math.PI * t), chan: false }
}
function ghamusino(ctx, o = {}) {
  const { fase = 0, modo = 'anda', pend = 0, alerta = 1, xadeo = 0, parp = 0, tempo = 0 } = o
  const quieto = modo === 'queda'
  const f = quieto ? 0 : fase
  const cadencia = modo === 'corre' ? 2 : 1
  // Body bob: twice per stride on the walk, one deep bound on the run, breathing when idle.
  const bob = quieto
    ? -0.008 * Math.sin(tempo * 1.7)
    : modo === 'corre'
      ? -0.045 * Math.abs(Math.sin(Math.PI * f * 2))
      : -0.014 * Math.sin(2 * Math.PI * f * 2 * cadencia + 1.1)
  const pitch = (quieto ? 0.01 * Math.sin(tempo * 1.1) : 0.05 * Math.sin(2 * Math.PI * f + 0.7)) - Math.max(-0.25, Math.min(0.25, pend)) * 0.55
  const coral = TINTA.coral
  const escuro = mesturar(TINTA.coral, MESTURA.fondo, 0.5) // far-side legs
  const fondo = MESTURA.fondo

  ctx.save()
  ctx.translate(0, bob)
  ctx.rotate(pitch * 0.35)

  // Tail: spline with lag, gorse tuft. Angles in screen space (y down): back is -x, up is -y.
  {
    const pts = [{ x: -0.385, y: -0.44 }]
    for (let i = 1; i <= 4; i++) {
      const onda = quieto ? 0.3 * Math.sin(tempo * 0.9 - i * 0.7) : (0.4 + 0.25 * alerta) * Math.sin(2 * Math.PI * f * cadencia - i * 0.85)
      // Base direction: back and up (screen y is down); the tip curls over into an S, the wave lags.
      const a = Math.PI + 0.85 + i * 0.3 + onda + pend * 0.5
      const len = 0.105
      pts.push({ x: pts[i - 1].x + Math.cos(a) * len, y: pts[i - 1].y + Math.sin(a) * len })
    }
    ctx.strokeStyle = coral; ctx.lineCap = 'round'
    for (let i = 0; i < pts.length - 1; i++) {
      ctx.lineWidth = 0.07 - i * 0.012
      ctx.beginPath(); ctx.moveTo(pts[i].x, pts[i].y); ctx.lineTo(pts[i + 1].x, pts[i + 1].y); ctx.stroke()
    }
    const tip = pts[pts.length - 1], prev = pts[pts.length - 2]
    const ta = Math.atan2(tip.y - prev.y, tip.x - prev.x)
    ctx.fillStyle = TINTA.gorse
    ctx.save(); ctx.translate(tip.x, tip.y); ctx.rotate(ta)
    ctx.beginPath(); ctx.moveTo(0, -0.032); ctx.quadraticCurveTo(0.08, -0.016, 0.11, 0); ctx.quadraticCurveTo(0.08, 0.02, 0, 0.034); ctx.closePath(); ctx.fill()
    ctx.restore()
  }

  // Far legs (darker), then near legs after the body.
  // Diagonal gait: near-front pairs with far-rear (phase 0), far-front with near-rear (0.5).
  const pernas = [
    { cx: 0.17, cy: -0.36, off: 0.5, bend: 1 },   // front far
    { cx: -0.36, cy: -0.34, off: 0, bend: -1 },   // rear far
    { cx: 0.235, cy: -0.355, off: 0, bend: 1 },   // front near
    { cx: -0.3, cy: -0.335, off: 0.5, bend: -1 }, // rear near
  ]
  const pintaPerna = (p, cor, desprace) => {
    const dx = desprace || 0
    const tr = quieto ? { x: dx, y: 0 } : traxectoriaPe(f + p.off, modo)
    const hip = { x: p.cx + dx * 0.3, y: p.cy }
    const pe = { x: p.cx + tr.x + dx * 0.7, y: tr.y }
    const xeonllo = ikPerna(hip.x, hip.y, pe.x, pe.y, 0.18, 0.18, p.bend)
    ctx.strokeStyle = cor; ctx.lineCap = 'round'
    ctx.lineWidth = 0.07
    ctx.beginPath(); ctx.moveTo(hip.x, hip.y); ctx.lineTo(xeonllo.x, xeonllo.y); ctx.stroke()
    ctx.lineWidth = 0.05
    ctx.beginPath(); ctx.moveTo(xeonllo.x, xeonllo.y); ctx.lineTo(pe.x, pe.y); ctx.stroke()
    ctx.fillStyle = cor
    ctx.beginPath(); ctx.ellipse(pe.x + 0.014, pe.y - 0.014, 0.044, 0.02, 0, 0, 7); ctx.fill()
  }
  pintaPerna(pernas[0], escuro, 0.04)
  pintaPerna(pernas[1], escuro, -0.05)

  // Body.
  ctx.fillStyle = coral
  ctx.beginPath()
  ctx.moveTo(-0.36, -0.3)
  ctx.quadraticCurveTo(-0.45, -0.36, -0.4, -0.47)
  ctx.quadraticCurveTo(-0.35, -0.555, -0.19, -0.535)
  ctx.quadraticCurveTo(0.06, -0.515, 0.21, -0.495)
  ctx.quadraticCurveTo(0.315, -0.48, 0.335, -0.4)
  ctx.quadraticCurveTo(0.355, -0.31, 0.26, -0.26)
  ctx.quadraticCurveTo(0.08, -0.205, -0.12, -0.225)
  ctx.quadraticCurveTo(-0.29, -0.24, -0.36, -0.3)
  ctx.closePath(); ctx.fill()
  // Belly shade.
  ctx.fillStyle = mesturar(coral, TINTA.papel, 0.3)
  ctx.beginPath()
  ctx.moveTo(0.26, -0.27); ctx.quadraticCurveTo(0.08, -0.215, -0.12, -0.23)
  ctx.quadraticCurveTo(-0.24, -0.238, -0.31, -0.26)
  ctx.quadraticCurveTo(-0.1, -0.27, 0.1, -0.28)
  ctx.quadraticCurveTo(0.2, -0.29, 0.26, -0.27)
  ctx.closePath(); ctx.fill()

  pintaPerna(pernas[2], coral)
  pintaPerna(pernas[3], coral)

  // Neck + head group, nods with the gait and the slope.
  const cabeceo = (quieto ? 0.015 * Math.sin(tempo * 1.1 + 2) : 0.05 * Math.sin(2 * Math.PI * f + 2.4)) + Math.max(-0.3, Math.min(0.3, pend)) * 0.5 + xadeo * 0.16
  ctx.save()
  ctx.translate(0.24, -0.44)
  ctx.rotate(cabeceo)
  ctx.translate(-0.24, 0.44)
  ctx.fillStyle = coral
  ctx.beginPath() // neck, thick
  ctx.moveTo(0.18, -0.42)
  ctx.quadraticCurveTo(0.32, -0.46, 0.4, -0.56)
  ctx.lineTo(0.52, -0.5)
  ctx.quadraticCurveTo(0.42, -0.36, 0.28, -0.32)
  ctx.closePath(); ctx.fill()
  // Ears (behind the skull): two big leaves, lagging the stride.
  const orella = (bx, by, ang, lon, cor, interior) => {
    ctx.save(); ctx.translate(bx, by); ctx.rotate(ang)
    ctx.fillStyle = cor
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(-0.05, -lon * 0.55, 0, -lon)
    ctx.quadraticCurveTo(0.045, -lon * 0.55, 0.035, 0)
    ctx.closePath(); ctx.fill()
    if (interior) {
      ctx.fillStyle = interior
      ctx.beginPath()
      ctx.moveTo(0.008, -0.03)
      ctx.quadraticCurveTo(-0.028, -lon * 0.5, 0.002, -lon * 0.82)
      ctx.quadraticCurveTo(0.03, -lon * 0.5, 0.027, -0.03)
      ctx.closePath(); ctx.fill()
    }
    ctx.restore()
  }
  const ondaOrella = quieto
    ? 0.1 * Math.sin(tempo * 0.8 + 1) + (1 - alerta) * 0.3
    : 0.16 * Math.sin(2 * Math.PI * f * cadencia - 0.9) * (0.4 + 0.6 * alerta) + (1 - alerta) * 0.35
  orella(0.4, -0.66, -0.62 - ondaOrella, 0.26, escuro, null)
  // Skull.
  ctx.fillStyle = coral
  ctx.beginPath(); ctx.ellipse(0.47, -0.585, 0.098, 0.088, -0.12, 0, 7); ctx.fill()
  ctx.beginPath() // muzzle
  ctx.moveTo(0.52, -0.63)
  ctx.quadraticCurveTo(0.645, -0.615, 0.665, -0.55)
  ctx.quadraticCurveTo(0.645, -0.495, 0.55, -0.505)
  ctx.quadraticCurveTo(0.5, -0.53, 0.52, -0.63)
  ctx.closePath(); ctx.fill()
  // Panting mouth.
  if (xadeo > 0.05) {
    ctx.fillStyle = fondo
    ctx.beginPath()
    ctx.moveTo(0.56, -0.512); ctx.quadraticCurveTo(0.62, -0.5, 0.645, -0.52)
    ctx.quadraticCurveTo(0.62, -0.47 - 0.02 * xadeo, 0.565, -0.49)
    ctx.closePath(); ctx.fill()
    ctx.fillStyle = MESTURA.laranxa
    ctx.beginPath(); ctx.ellipse(0.615, -0.478, 0.022 * xadeo + 0.008, 0.03 * xadeo + 0.006, 0.3, 0, 7); ctx.fill()
  }
  // Near ear, big, raked back.
  orella(0.435, -0.655, -0.34 - ondaOrella * 1.2, 0.33, coral, mesturar(coral, fondo, 0.55))
  // Eye: paper almond, dark pupil, suspicious lid.
  const ollo = { x: 0.5, y: -0.6 }
  ctx.fillStyle = TINTA.papel
  ctx.save(); ctx.translate(ollo.x, ollo.y); ctx.rotate(-0.15)
  ctx.beginPath(); ctx.ellipse(0, 0, 0.042, 0.03 * (1 - parp * 0.85), 0, 0, 7); ctx.fill()
  ctx.fillStyle = fondo
  ctx.beginPath(); ctx.arc(0.012, 0, 0.017 * (1 - parp * 0.8), 0, 7); ctx.fill()
  ctx.restore()
  ctx.strokeStyle = fondo; ctx.lineWidth = 0.014; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(0.462, -0.628); ctx.lineTo(0.535, -0.636); ctx.stroke() // lid
  // Nose.
  ctx.fillStyle = fondo
  ctx.beginPath(); ctx.arc(0.655, -0.548, 0.022, 0, 7); ctx.fill()
  ctx.restore() // head group

  ctx.restore() // body transform
}

// ---- gravado stamps (3D models printed as flat ink) ------------------------------------
// Ink table checked by the art direction: light, mid, shade per material.
const TINTAS_G = {
  '*': ['#F4F7FA', '#A9B7E0', '#6F86C9'],
  rocha: ['#6F86C9', '#1C3FAA', '#021A33'],
  toxo: ['#FFC91F', '#FFC91F', '#E09A00'],
  // back-row houses print in blues, so the coral walker always stands out
  lonxeTella: ['#8FA0D8', '#6F86C9', '#4A66BC'],
  lonxeTinta: ['#4A66BC', '#4A66BC', '#1C3FAA'],
  pena: ['#A9B7E0', '#6F86C9', '#1C3FAA'],
  tella: ['#FF6B4A', '#E8431F', '#8E2A2A'],
  tinta: ['#1C3FAA', '#1C3FAA', '#021A33'],
  pino: ['#2C8F6C', '#0F6B4F', '#0A3D3A'],
  folla: ['#2C8F6C', '#0F6B4F', '#0A3D3A'],
  tronco: ['#021A33', '#021A33', '#021A33'],
  dorna: ['#FF6B4A', '#E8431F', '#8E2A2A'],
  auga: ['#1C3FAA', '#1C3FAA', '#1C3FAA'],
  nube: ['#F4F7FA', '#F4F7FA', '#A9B7E0'],
  pel: ['#FF6B4A', '#FF6B4A', '#E8431F'],
  claro: ['#F4F7FA', '#FFC91F', '#FFC91F'],
}
const _grav = new Map()
/** Print a model once per (model, size, turn, tilt) and reuse the stamp. */
function seloGravado(nome, partes, alto, { xiro = 0.6, picado = 0.2 } = {}) {
  alto = Math.max(24, Math.round(alto / 6) * 6)
  const xi = Math.round(xiro * 20) / 20, pi = Math.round(picado * 20) / 20
  const clave = `${nome}@${alto}@${xi}@${pi}`
  let g = _grav.get(clave)
  if (!g) {
    g = gravado(partes, { alto, xiro: xi, picado: pi, tintas: TINTAS_G })
    _grav.set(clave, g)
    if (_grav.size > 90) _grav.delete(_grav.keys().next().value)
  }
  return g
}
const GSEL = {
  casa: (h, o) => seloGravado('casa', MODELOS.casa, h, o),
  pino: (h, o) => seloGravado('pino', MODELOS.pino, h, o),
  arbore: (h, o) => seloGravado('arbore', MODELOS.arbore, h, o),
  torre: (h, o) => seloGravado('torre', MODELOS.torre, h, o),
  muro: (h, o) => seloGravado('muro', MODELOS.muro, h, o),
  virxe: (h, o) => seloGravado('virxe', MODELOS.virxe, h, o),
  cruceiro: (h, o) => seloGravado('cruceiro', MODELOS.cruceiro, h, o),
  dorna: (h, o) => seloGravado('dorna', MODELOS.dorna, h, o),
  petro: (h, o) => seloGravado('petro', MODELOS.petro, h, o),
  penedo: (h, o) => seloGravado('penedo', MODELOS.penedo, h, o),
  casaLonxe: (h, o) => seloGravado('casaLonxe', MODELOS.casa.map((p) => ({ ...p, m: { tella: 'lonxeTella', tinta: 'lonxeTinta' }[p.m] ?? p.m })), h, o),
  penaEscura: (h, o) => seloGravado('penaEscura', MODELOS.penedo.map((p) => ({ ...p, m: 'pena' })), h, o),
  fonte: (h, o) => seloGravado('fonte', MODELOS.fonte, h, o),
  nube: (h, o) => seloGravado('nube', MODELOS.nube, h, o),
  ghamusino: (h, o) => seloGravado('ghamusino', Object.values(GHAMUSINO).flat(), h, o),
}

// ---- the smoothed ground ----------------------------------------------------------------
// The real profile is noisy at 30 m; the drawn ground is smoothed, the figures never are.
let _CHAN = null
function chanPerfil() {
  if (_CHAN) return _CHAN
  const L = DATOS.ruta.liña, n = L.length
  const brut = L.map((p) => p[2])
  const media = brut.map((v, i) => {
    let s = 0, c = 0
    for (let j = i - 3; j <= i + 3; j++) { s += brut[Math.min(Math.max(j, 0), n - 1)]; c++ }
    return s / c
  })
  const alt = media.map((v, i) => (i === 0 || i === n - 1 ? v : (media[i - 1] + 2 * v + media[i + 1]) / 4))
  _CHAN = { paso: DATOS.ruta.paso, fin: (n - 1) * DATOS.ruta.paso, alt, n }
  return _CHAN
}
/** Smoothed ground altitude (m) at distance d (m). */
function chan(d) {
  const C = chanPerfil()
  const t = Math.min(Math.max(d, 0), C.fin) / C.paso
  const i = Math.min(t | 0, C.n - 2), f = t - i
  return C.alt[i] + (C.alt[i + 1] - C.alt[i]) * f
}
/** Smoothed ground slope (m/m) at distance d. */
function pendChan(d) { return (chan(d + 18) - chan(d - 18)) / 36 }
