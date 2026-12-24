// pedra.js — shared kit for Direction B "Pedra".
// Granite bake (tileable albedo + height), petroglyph motifs drawn as pecked grooves,
// the monoline stroke alphabet for the wordmark, the ghamusino, icons and GLSL chunks.
// Depends on kit/gl.js helpers when used from WebGL boards.
const PEDRA = (() => {
  const COR = {
    granitoEsc: '#8E8A88', granitoCla: '#C9BFB8', rosa: '#B99C92',
    lousa: '#2B3138', crepusculo: '#4B6078', facho: '#FFD9A0',
    lique: '#E3B62B', liqueVerde: '#A9B89A', cal: '#F3EEE6',
    noite: '#1B2027',
  }

  // ---------- seeded PRNG (mulberry32) ----------
  function azar(semente = 1) {
    let a = semente >>> 0
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0
      let t = Math.imul(a ^ (a >>> 15), 1 | a)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }
  const suave = (t) => t * t * (3 - 2 * t)
  const limita = (v, a, b) => v < a ? a : v > b ? b : v
  const mestura = (a, b, t) => a + (b - a) * t
  const pasoSuave = (e0, e1, x) => { const t = limita((x - e0) / (e1 - e0 || 1e-9), 0, 1); return suave(t) }

  // ---------- tileable value noise ----------
  // Lattice hashed with a period so the tile repeats seamlessly.
  function ruidoFabrica(semente) {
    const rnd = azar(semente)
    const T = new Float32Array(1 << 16)
    for (let i = 0; i < T.length; i++) T[i] = rnd()
    function valor(i, j, per) {
      i = ((i % per) + per) % per; j = ((j % per) + per) % per
      return T[((i * 92837111) ^ (j * 689287499)) & 65535]
    }
    /** x, y in tile units [0,1); per = lattice cells per tile. */
    function ruido(x, y, per) {
      const fx = x * per, fy = y * per
      const i = Math.floor(fx), j = Math.floor(fy)
      const a = suave(fx - i), b = suave(fy - j)
      return mestura(mestura(valor(i, j, per), valor(i + 1, j, per), a), mestura(valor(i, j + 1, per), valor(i + 1, j + 1, per), a), b)
    }
    function fbm(x, y, per, oct = 4, gan = 0.5) {
      let s = 0, a = 0.5, n = 0, p = per
      for (let o = 0; o < oct; o++) { s += a * ruido(x, y, p); n += a; a *= gan; p *= 2 }
      return s / n
    }
    /** ridged: thin lines where the field crosses 0.5 */
    function crista(x, y, per, oct = 3) { return 1 - Math.abs(fbm(x, y, per, oct) * 2 - 1) }
    return { ruido, fbm, crista }
  }

  // ---------- granite bake ----------
  /**
   * Bakes a tileable granite slab once: albedo canvas (RGB colour, A = mica sparkle)
   * and a height Uint8Array (grain + undulation + cracks). tam should be 512.
   */
  function bakeGranito({ tam = 512, semente = 11 } = {}) {
    const N1 = ruidoFabrica(semente), N2 = ruidoFabrica(semente + 7919), N3 = ruidoFabrica(semente + 104729)
    const cv = document.createElement('canvas'); cv.width = cv.height = tam
    const ctx = cv.getContext('2d', { willReadFrequently: true })
    const img = ctx.createImageData(tam, tam)
    const px = img.data
    const alt = new Uint8Array(tam * tam)
    // colour stops (parsed once)
    const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
    const cEsc = hex('#847C76'), cCla = hex('#BDB2AA'), cRosa = hex('#B99C92'), cBiot = hex('#574C43'), cLiqA = hex('#A99A5C'), cLiqV = hex('#8E9C85')
    for (let y = 0; y < tam; y++) {
      const v = y / tam
      for (let x = 0; x < tam; x++) {
        const u = x / tam, k = y * tam + x
        // domain warp for mineral mottling
        const wu = u + (N2.fbm(u, v, 4, 2) - 0.5) * 0.08
        const wv = v + (N2.fbm(u + 0.37, v + 0.11, 4, 2) - 0.5) * 0.08
        const mote = N1.fbm(wu, wv, 7, 4)            // grey ↔ light mineral
        const rosa = pasoSuave(0.56, 0.74, N3.fbm(u, v, 3, 3)) // pinkish feldspar patches
        const biot = Math.max(pasoSuave(0.80, 0.88, N2.fbm(u, v, 90, 2)) * 0.7, pasoSuave(0.84, 0.91, N3.fbm(u + 0.4, v + 0.15, 150, 2)) * 0.5) // biotite specks, varied size
        const mica = pasoSuave(0.92, 0.96, N3.fbm(u, v, 200, 2)) // quartz/mica sparkle, fine
        // lichen: patchy with soft lobed edges, two kinds
        const lobA = N3.fbm(u, v, 16, 2) - 0.5
        const lobV = N1.fbm(u + 0.2, v + 0.6, 14, 2) - 0.5
        const lA = pasoSuave(0.60, 0.76, N1.fbm(u, v, 4.2, 3) + lobA * 0.22) * pasoSuave(0.42, 0.6, N3.fbm(u, v, 34, 2))
        const lV = pasoSuave(0.62, 0.78, N2.fbm(u + 0.5, v + 0.2, 3.6, 3) + lobV * 0.22) * pasoSuave(0.42, 0.6, N1.fbm(u, v, 41, 2))
        // height: soft undulation + crystalline grain + cracks
        const ond = N1.fbm(u, v, 3, 3)
        const gran = N2.fbm(u, v, 64, 4)
        const medio = N3.fbm(u, v, 14, 3)
        const micro0 = N3.ruido(u, v, 150)
        const greta = Math.max(pasoSuave(0.992, 1.0, N1.crista(u, v, 4)), pasoSuave(0.995, 1.0, N2.crista(u + 0.3, v + 0.7, 7)) * 0.7)
        const h = limita(ond * 0.18 + gran * 0.44 + medio * 0.24 + micro0 * 0.08 + 0.10 - greta * 0.28, 0, 1)
        alt[k] = (h * 255) | 0
        // albedo
        const mc = suave(limita((mote - 0.5) * 1.35 + 0.5, 0, 1))
        let r = mestura(cEsc[0], cCla[0], mc), g = mestura(cEsc[1], cCla[1], mc), b = mestura(cEsc[2], cCla[2], mc)
        r = mestura(r, cRosa[0], rosa * 0.65); g = mestura(g, cRosa[1], rosa * 0.65); b = mestura(b, cRosa[2], rosa * 0.65)
        r = mestura(r, cBiot[0], biot * 0.7); g = mestura(g, cBiot[1], biot * 0.7); b = mestura(b, cBiot[2], biot * 0.7)
        r = mestura(r, cLiqA[0], lA * 0.55); g = mestura(g, cLiqA[1], lA * 0.55); b = mestura(b, cLiqA[2], lA * 0.55)
        r = mestura(r, cLiqV[0], lV * 0.5 * (1 - lA)); g = mestura(g, cLiqV[1], lV * 0.5 * (1 - lA)); b = mestura(b, cLiqV[2], lV * 0.5 * (1 - lA))
        r = mestura(r, 215, mica * 0.8); g = mestura(g, 210, mica * 0.8); b = mestura(b, 198, mica * 0.8)
        const o = k * 4
        px[o] = r; px[o + 1] = g; px[o + 2] = b; px[o + 3] = 128 + mica * 127
      }
    }
    ctx.putImageData(img, 0, 0)
    return { albedo: cv, altura: alt, tam }
  }

  // ---------- pecked groove stroke ----------
  /**
   * Strokes the current path as a pecked groove on a depth canvas
   * (white = carved). ancho = groove width in canvas px.
   */
  function puntear(ctx, ancho, { alfa = 1, halo = true } = {}) {
    ctx.save()
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.strokeStyle = '#f00' // depth lives in R only
    if (halo) {
      ctx.globalAlpha = 0.22 * alfa; ctx.lineWidth = ancho * 1.9
      ctx.setLineDash([ancho * 0.02, ancho * 1.05]); ctx.stroke()
      ctx.globalAlpha = 0.45 * alfa; ctx.lineWidth = ancho * 1.25
      ctx.setLineDash([ancho * 0.02, ancho * 0.30]); ctx.lineDashOffset = ancho * 0.7; ctx.stroke()
    }
    ctx.globalAlpha = 0.92 * alfa; ctx.lineWidth = ancho * 0.78
    ctx.setLineDash([]); ctx.stroke()
    ctx.restore()
  }
  /** Adds a little hand jitter to a list of points. */
  function tremer(pts, rnd, amt = 1.6) {
    return pts.map(([x, y]) => [x + (rnd() - 0.5) * amt, y + (rnd() - 0.5) * amt])
  }
  function camiño(ctx, pts, pechar = false) {
    ctx.beginPath()
    pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
    if (pechar) ctx.closePath()
  }

  // ---------- petroglyph motifs ----------
  // All motifs build paths in the current transform and stroke them pecked.
  // Style: Galician bronze-age line work — simple quadrupeds, Atlantic circles.
  const motivos = {
    /** Concentric circles with a radial groove and central cup mark (classic Atlantic motif). */
    circulos(ctx, x, y, r, aneis = 4, { ancho = null, semente = 3, alfa = 1, ranhura = true } = {}) {
      const rnd = azar(semente); const a = ancho ?? Math.max(2.4, r * 0.11)
      ctx.save(); ctx.translate(x, y); ctx.rotate((rnd() - 0.5) * 0.3)
      const angR = rnd() * Math.PI * 2
      for (let i = aneis; i >= 1; i--) {
        const rr = r * (i / aneis)
        const pts = []
        for (let s = 0; s <= 26; s++) {
          const t = s / 26 * Math.PI * 2
          pts.push([Math.cos(t) * rr * (1 + (rnd() - 0.5) * 0.035), Math.sin(t) * rr * (1 + (rnd() - 0.5) * 0.035)])
        }
        camiño(ctx, pts, true); puntear(ctx, a, { alfa })
      }
      if (ranhura) {
        camiño(ctx, [[0, 0], [Math.cos(angR) * r * 1.22, Math.sin(angR) * r * 1.22]]); puntear(ctx, a * 0.9, { alfa })
      }
      ctx.beginPath(); ctx.arc(0, 0, a * 0.85, 0, 7); ctx.fillStyle = '#f00'
      ctx.globalAlpha = 0.95 * alfa; ctx.fill(); ctx.globalAlpha = 1
      ctx.restore()
    },
    /** Cluster of cup marks. */
    cuncas(ctx, x, y, r, n = 5, { ancho = null, semente = 9, alfa = 1 } = {}) {
      const rnd = azar(semente); const a = ancho ?? Math.max(2, r * 0.16)
      for (let i = 0; i < n; i++) {
        const t = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r
        const px = x + Math.cos(t) * d, py = y + Math.sin(t) * d, rr = a * (0.7 + rnd() * 0.7)
        ctx.beginPath(); ctx.arc(px, py, rr, 0, 7)
        ctx.save(); ctx.globalAlpha = 0.85 * alfa; ctx.fillStyle = '#f00'; ctx.fill(); ctx.restore()
        ctx.beginPath(); ctx.arc(px, py, rr * 1.7, 0, 7); puntear(ctx, rr * 0.5, { alfa: alfa * 0.8, halo: false })
      }
    },
    espiral(ctx, x, y, r, voltas = 2.4, { ancho = null, semente = 5, alfa = 1, dir = 1 } = {}) {
      const rnd = azar(semente); const a = ancho ?? Math.max(2, r * 0.09)
      const pts = []
      for (let s = 0; s <= 90; s++) {
        const t = s / 90, ang = dir * t * voltas * Math.PI * 2
        const rr = 3 + t * r
        pts.push([x + Math.cos(ang) * rr + (rnd() - 0.5) * 1.2, y + Math.sin(ang) * rr + (rnd() - 0.5) * 1.2])
      }
      camiño(ctx, pts); puntear(ctx, a, { alfa })
    },
    /**
     * Deer in the Galician bronze-age manner: one thick pecked line for back and neck,
     * a simple body, four short separate legs, big branching antlers.
     * variante: 0 standing, 1 walking, 2 grazing, 3 alert (big antlers)
     */
    cervo(ctx, x, y, s, { flip = false, semente = 1, alfa = 1, ancho = null, variante = 0 } = {}) {
      const rnd = azar(semente); const a = ancho ?? Math.max(2, s * 0.06)
      ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1)
      const J = (pts) => tremer(pts.map(([q, r]) => [q * s, r * s]), rnd, s * 0.014)
      const pasta = variante === 2
      // back + neck + head: one continuous thick line
      const espiña = pasta
        ? [[0.40, -0.06], [0.10, -0.16], [-0.16, -0.17], [-0.34, -0.13], [-0.46, -0.02], [-0.56, 0.06], [-0.68, 0.10]]
        : [[0.40, -0.06], [0.10, -0.16], [-0.16, -0.18], [-0.34, -0.16], [-0.46, -0.34], [-0.54, -0.44], [-0.68, -0.42]]
      camiño(ctx, J(espiña)); puntear(ctx, a * 1.15, { alfa })
      // simple body: belly + chest + rump
      camiño(ctx, J([[-0.22, 0.05], [0.0, 0.08], [0.20, 0.05]])); puntear(ctx, a * 0.85, { alfa })
      camiño(ctx, J([[-0.34, -0.14], [-0.28, 0.05]])); puntear(ctx, a * 0.8, { alfa })
      camiño(ctx, J([[0.40, -0.06], [0.34, 0.05]])); puntear(ctx, a * 0.8, { alfa })
      // four short separate legs
      const paso = variante === 1 ? 0.10 : 0.02
      for (const [lx, ly, bx, by] of [[-0.26, 0.05, -0.28 - paso, 0.32], [-0.14, 0.07, -0.10 + paso, 0.33], [0.14, 0.07, 0.10 - paso, 0.33], [0.28, 0.05, 0.33 + paso, 0.31]]) {
        camiño(ctx, J([[lx, ly], [bx, by]])); puntear(ctx, a * 0.8, { alfa })
      }
      // big branching antlers (swept back when grazing)
      const hx = pasta ? -0.56 : -0.52, hy = pasta ? 0.02 : -0.48
      const k = variante === 3 ? 1.25 : 1.0
      camiño(ctx, J([[hx, hy], [hx + 0.10 * k, hy - 0.26 * k], [hx + 0.20 * k, hy - 0.40 * k]])); puntear(ctx, a * 0.75, { alfa })
      camiño(ctx, J([[hx + 0.06 * k, hy - 0.16 * k], [hx - 0.06 * k, hy - 0.26 * k]])); puntear(ctx, a * 0.6, { alfa })
      camiño(ctx, J([[hx + 0.14 * k, hy - 0.30 * k], [hx + 0.04 * k, hy - 0.42 * k]])); puntear(ctx, a * 0.6, { alfa })
      camiño(ctx, J([[hx - 0.02, hy], [hx - 0.12 * k, hy - 0.20 * k], [hx - 0.20 * k, hy - 0.26 * k]])); puntear(ctx, a * 0.65, { alfa })
      // tail
      camiño(ctx, J([[0.40, -0.06], [0.48, -0.16]])); puntear(ctx, a * 0.6, { alfa })
      ctx.restore()
    },
    /** Horse: same grammar, heavier, mane and long tail, no antlers. */
    cabalo(ctx, x, y, s, { flip = false, semente = 2, alfa = 1, ancho = null, variante = 0 } = {}) {
      const rnd = azar(semente); const a = ancho ?? Math.max(2, s * 0.06)
      ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1)
      const J = (pts) => tremer(pts.map(([q, r]) => [q * s, r * s]), rnd, s * 0.014)
      camiño(ctx, J([[0.42, -0.04], [0.12, -0.16], [-0.14, -0.18], [-0.32, -0.14], [-0.44, -0.32], [-0.54, -0.42], [-0.70, -0.44], [-0.76, -0.36]])); puntear(ctx, a * 1.2, { alfa })
      camiño(ctx, J([[-0.20, 0.08], [0.04, 0.11], [0.24, 0.07]])); puntear(ctx, a * 0.9, { alfa })
      camiño(ctx, J([[-0.32, -0.12], [-0.26, 0.08]])); puntear(ctx, a * 0.8, { alfa })
      camiño(ctx, J([[0.42, -0.04], [0.36, 0.07]])); puntear(ctx, a * 0.8, { alfa })
      const paso = variante === 1 ? 0.10 : 0.02
      for (const [lx, ly, bx, by] of [[-0.24, 0.08, -0.26 - paso, 0.36], [-0.12, 0.10, -0.08 + paso, 0.37], [0.16, 0.09, 0.12 - paso, 0.37], [0.30, 0.07, 0.35 + paso, 0.35]]) {
        camiño(ctx, J([[lx, ly], [bx, by]])); puntear(ctx, a * 0.85, { alfa })
      }
      camiño(ctx, J([[-0.36, -0.16], [-0.46, -0.30]])); puntear(ctx, a * 1.1, { alfa })
      camiño(ctx, J([[0.42, -0.02], [0.54, 0.06], [0.58, 0.22], [0.54, 0.36]])); puntear(ctx, a * 0.7, { alfa })
      ctx.restore()
    },
    /** The ghamusino: small quadruped, big ears, long suspicious tail (same grammar as the icon). */
    ghamusino(ctx, x, y, s, { flip = false, semente = 4, alfa = 1, ancho = null } = {}) {
      const rnd = azar(semente); const a = ancho ?? Math.max(2, s * 0.06)
      ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1)
      const J = (pts) => tremer(pts.map(([q, r]) => [q * s, r * s]), rnd, s * 0.014)
      // body: one rounded line
      camiño(ctx, J([[-0.32, -0.02], [-0.18, -0.13], [0.10, -0.14], [0.28, -0.05], [0.30, 0.08], [0.10, 0.16], [-0.18, 0.15], [-0.32, 0.06], [-0.32, -0.02]]), true)
      puntear(ctx, a, { alfa })
      // four short legs
      for (const [lx, ly, bx, by] of [[-0.22, 0.14, -0.24, 0.36], [-0.10, 0.16, -0.08, 0.37], [0.10, 0.16, 0.08, 0.37], [0.22, 0.13, 0.26, 0.35]]) {
        camiño(ctx, J([[lx, ly], [bx, by]])); puntear(ctx, a * 0.8, { alfa })
      }
      // neck + head
      camiño(ctx, J([[0.24, -0.10], [0.38, -0.26]])); puntear(ctx, a * 0.9, { alfa })
      ctx.beginPath(); ctx.arc(0.44 * s, -0.32 * s, 0.10 * s, 0, 7); puntear(ctx, a * 0.8, { alfa })
      // big ears
      camiño(ctx, J([[0.40, -0.40], [0.34, -0.62]])); puntear(ctx, a * 0.7, { alfa })
      camiño(ctx, J([[0.48, -0.41], [0.52, -0.63]])); puntear(ctx, a * 0.7, { alfa })
      // long tail curling up
      camiño(ctx, J([[-0.32, -0.04], [-0.50, -0.02], [-0.60, -0.16], [-0.56, -0.34]])); puntear(ctx, a * 0.7, { alfa })
      // eye: a cup mark
      ctx.beginPath(); ctx.arc(0.46 * s, -0.33 * s, a * 0.4, 0, 7)
      ctx.save(); ctx.globalAlpha = alfa; ctx.fillStyle = '#f00'; ctx.fill(); ctx.restore()
      ctx.restore()
    },
    /** Cruceiro da Santísima Trindade: cross with visible arms on a stepped base,
     *  under a canopy held by four columns. */
    cruceiro(ctx, x, y, s, { semente = 6, alfa = 1, ancho = null } = {}) {
      const rnd = azar(semente); const a = ancho ?? Math.max(2, s * 0.045)
      ctx.save(); ctx.translate(x, y)
      const J = (pts) => tremer(pts, rnd, s * 0.01)
      // stepped base
      for (const [w, yy] of [[0.92, 0.52], [0.72, 0.42], [0.52, 0.32]]) {
        camiño(ctx, J([[-w / 2 * s, yy * s], [w / 2 * s, yy * s]])); puntear(ctx, a, { alfa })
      }
      // four columns of the canopy: two front, two behind (shorter, inset)
      for (const [cx, top, bot] of [[-0.40, -0.62, 0.32], [0.40, -0.62, 0.32], [-0.26, -0.56, 0.24], [0.26, -0.56, 0.24]]) {
        camiño(ctx, J([[cx * s, top * s], [cx * s, bot * s]])); puntear(ctx, a * 0.7, { alfa: alfa * (Math.abs(cx) > 0.3 ? 1 : 0.75) })
      }
      // canopy roof
      camiño(ctx, J([[-0.46 * s, -0.64 * s], [0.46 * s, -0.64 * s]])); puntear(ctx, a * 0.9, { alfa })
      camiño(ctx, J([[-0.46 * s, -0.68 * s], [0.46 * s, -0.68 * s]])); puntear(ctx, a * 0.55, { alfa: alfa * 0.8 })
      // shaft and cross with visible arms
      camiño(ctx, J([[0, 0.32 * s], [0, -0.44 * s]])); puntear(ctx, a * 1.05, { alfa })
      camiño(ctx, J([[-0.17 * s, -0.24 * s], [0.17 * s, -0.24 * s]])); puntear(ctx, a, { alfa })
      camiño(ctx, J([[-0.17 * s, -0.24 * s], [-0.17 * s, -0.19 * s]])); puntear(ctx, a * 0.7, { alfa })
      camiño(ctx, J([[0.17 * s, -0.24 * s], [0.17 * s, -0.19 * s]])); puntear(ctx, a * 0.7, { alfa })
      ctx.restore()
    },
    /** Virxe da Rocha: votive stele — crowned figure on the rock holding a boat. */
    virxe(ctx, x, y, s, { semente = 8, alfa = 1, ancho = null } = {}) {
      const rnd = azar(semente); const a = ancho ?? Math.max(2, s * 0.04)
      ctx.save(); ctx.translate(x, y)
      const J = (pts) => tremer(pts, rnd, s * 0.01)
      // rock base
      camiño(ctx, J([[-0.55 * s, 0.5 * s], [-0.2 * s, 0.42 * s], [0.25 * s, 0.46 * s], [0.6 * s, 0.5 * s]])); puntear(ctx, a * 1.2, { alfa })
      // robe
      camiño(ctx, J([[-0.22 * s, 0.44 * s], [-0.10 * s, -0.10 * s], [0.10 * s, -0.10 * s], [0.22 * s, 0.44 * s]])); puntear(ctx, a, { alfa })
      camiño(ctx, J([[-0.16 * s, 0.20 * s], [0.16 * s, 0.20 * s]])); puntear(ctx, a * 0.6, { alfa: alfa * 0.8 })
      // head
      ctx.beginPath(); ctx.arc(0, -0.20 * s, 0.09 * s, 0, 7); puntear(ctx, a * 0.9, { alfa })
      // crown: three points
      camiño(ctx, J([[-0.08 * s, -0.28 * s], [-0.05 * s, -0.38 * s], [-0.02 * s, -0.29 * s], [0.01 * s, -0.40 * s], [0.04 * s, -0.29 * s], [0.07 * s, -0.37 * s], [0.09 * s, -0.27 * s]])); puntear(ctx, a * 0.7, { alfa })
      // arm holding the boat up
      camiño(ctx, J([[0.08 * s, -0.02 * s], [0.30 * s, -0.14 * s], [0.40 * s, -0.22 * s]])); puntear(ctx, a * 0.8, { alfa })
      // boat: hull, mast, sail
      camiño(ctx, J([[0.28 * s, -0.26 * s], [0.42 * s, -0.18 * s], [0.58 * s, -0.28 * s]])); puntear(ctx, a * 0.9, { alfa })
      camiño(ctx, J([[0.43 * s, -0.20 * s], [0.43 * s, -0.46 * s]])); puntear(ctx, a * 0.6, { alfa })
      camiño(ctx, J([[0.43 * s, -0.44 * s], [0.56 * s, -0.30 * s], [0.43 * s, -0.28 * s]])); puntear(ctx, a * 0.55, { alfa: alfa * 0.9 })
      // rays behind the crown
      for (const t of [-2.4, -1.9, -1.4, -0.9]) {
        camiño(ctx, [[Math.cos(t) * 0.15 * s, -0.24 * s + Math.sin(t) * 0.15 * s], [Math.cos(t) * 0.27 * s, -0.24 * s + Math.sin(t) * 0.27 * s]])
        puntear(ctx, a * 0.5, { alfa: alfa * 0.8, halo: false })
      }
      ctx.restore()
    },
    /** The great panel of Outeiro dos Lameiros: a herd moving one way, overlaps,
     *  empty rock around and two circle groups. Never a grid. */
    panelLameiros(ctx, x, y, w, h, { semente = 12, alfa = 1 } = {}) {
      const rnd = azar(semente + 1)
      const base = Math.min(w / 7, h / 4.2)
      const postos = []
      let intentos = 0
      while (postos.length < 12 && intentos++ < 90) {
        // clustered towards the moving front (left), empty rock at the edges
        const px = x + w * (0.16 + 0.62 * Math.pow(rnd(), 1.35)) + (rnd() - 0.5) * w * 0.10
        const py = y + h * (0.30 + 0.44 * rnd()) + (rnd() - 0.5) * h * 0.10
        if (postos.every(([qx, qy]) => Math.hypot(qx - px, qy - py) > base * 0.95)) postos.push([px, py])
      }
      postos.forEach(([px, py], i) => {
        const sm = base * (0.75 + rnd() * 0.65)
        const fn = { semente: (semente + i * 31) | 0, alfa: alfa * (0.8 + rnd() * 0.2), flip: false, variante: [1, 0, 1, 2, 3][i % 5] }
        if (rnd() < 0.68) motivos.cervo(ctx, px, py, sm, fn)
        else motivos.cabalo(ctx, px, py, sm, fn)
      })
      // two circle groups on the empty rock
      motivos.circulos(ctx, x + w * 0.90, y + h * 0.14, base * 0.62, 3, { semente: semente + 5, alfa: alfa * 0.9 })
      motivos.circulos(ctx, x + w * 0.08, y + h * 0.88, base * 0.52, 4, { semente: semente + 9, alfa: alfa * 0.85 })
    },
  }

  // ---------- stroke alphabet for the wordmark ----------
  // Monoline geometric lowercase, em box 1000 tall: ascender top 40, x-height top 300,
  // baseline 760, descender 940. Coordinates y-down (SVG style).
  const ALFABETO = {
    g: { w: 480, d: 'M425 530 A195 195 0 1 1 35 530 A195 195 0 1 1 425 530 M425 340 V810 Q425 930 285 930 Q175 930 130 855' },
    h: { w: 470, d: 'M60 40 V760 M60 430 Q60 300 235 300 Q410 300 410 430 V760' },
    a: { w: 465, d: 'M405 530 A190 190 0 1 1 25 530 A190 190 0 1 1 405 530 M405 340 V760' },
    m: { w: 640, d: 'M60 300 V760 M60 430 Q60 305 190 305 Q320 305 320 430 V760 M320 430 Q320 305 450 305 Q580 305 580 430 V760' },
    u: { w: 480, d: 'M60 300 V600 Q60 760 240 760 Q420 760 420 600 V300 M420 600 V760' },
    s: { w: 475, d: 'M400 385 Q400 300 240 300 Q90 300 90 400 Q90 490 245 525 Q400 560 400 660 Q400 760 240 760 Q95 760 85 675' },
    i: { w: 160, d: 'M80 300 V760 M112 140 A32 32 0 1 1 48 140 A32 32 0 1 1 112 140' },
    n: { w: 470, d: 'M60 300 V760 M60 430 Q60 300 235 300 Q410 300 410 430 V760' },
    o: { w: 480, d: 'M455 530 A215 215 0 1 1 25 530 A215 215 0 1 1 455 530' },
    ' ': { w: 300, d: '' },
  }
  /**
   * Builds one SVG path `d` for a word in the stroke alphabet.
   * Returns {d, ancho, alto, base} in the same units (alto 0..1000, base = baseline y).
   */
  function palabra(texto, { pista = 40 } = {}) {
    let x = 0, d = ''
    for (const c of String(texto)) {
      const gl = ALFABETO[c] ?? ALFABETO[c.normalize('NFD')[0]]
      if (!gl) continue
      if (gl.d) d += gl.d.split(/(?=[M])/).map((sub) => traducir(sub, x, 0)).join('')
      x += gl.w + pista
    }
    return { d, ancho: Math.max(0, x - pista), alto: 1000, base: 760 }
  }
  /** Translates the numbers of a path sub-string by (dx, dy). */
  function traducir(sub, dx, dy) {
    // Tokens: command letter followed by coordinate pairs; arcs have flags we must not shift.
    let out = '', nums = [], cmd = ''
    const flush = () => {
      if (!cmd) return
      if (cmd === 'M' || cmd === 'L' || cmd === 'Q' || cmd === 'T' || cmd === 'C') {
        for (let i = 0; i < nums.length; i += 2) out += (i ? ' ' : cmd) + (nums[i] + dx) + ' ' + (nums[i + 1] + dy)
      } else if (cmd === 'V') {
        out += 'V' + nums.map((n) => n + dy).join(' ')
      } else if (cmd === 'H') {
        out += 'H' + nums.map((n) => n + dx).join(' ')
      } else if (cmd === 'A') {
        // rx ry rot fa fs x y — shift only pairs at positions 5,6 of each 7-tuple
        let s = 'A'
        for (let i = 0; i < nums.length; i += 7) {
          s += `${nums[i]} ${nums[i + 1]} ${nums[i + 2]} ${nums[i + 3]} ${nums[i + 4]} ${nums[i + 5] + dx} ${nums[i + 6] + dy} `
        }
        out += s.trim()
      } else {
        out += cmd + nums.join(' ')
      }
      nums = []
    }
    const toks = sub.match(/[a-zA-Z]|-?\d*\.?\d+/g) || []
    for (const tk of toks) {
      if (/^[a-zA-Z]$/.test(tk)) { flush(); cmd = tk }
      else nums.push(parseFloat(tk))
    }
    flush()
    return out + ' '
  }
  /** Strokes a palabra() path into a 2D context (for the engraving canvas). */
  function debuxarPalabraCtx(ctx, p, x, y, escala) {
    const path = new Path2D(p.d)
    ctx.save()
    ctx.translate(x, y); ctx.scale(escala, escala)
    ctx.stroke(path) // caller sets stroke style; for grooves use puntearCtx
    ctx.restore()
  }
  /** Pecked groove version of a Path2D-compatible path `d`. */
  function puntearPath2D(ctx, d, ancho, { alfa = 1 } = {}) {
    const path = new Path2D(d)
    ctx.save()
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#fff'
    ctx.globalAlpha = 0.25 * alfa; ctx.lineWidth = ancho * 1.8
    ctx.setLineDash([ancho * 0.02, ancho * 1.0]); ctx.stroke(path)
    ctx.globalAlpha = 0.5 * alfa; ctx.lineWidth = ancho * 1.2
    ctx.setLineDash([ancho * 0.02, ancho * 0.5]); ctx.lineDashOffset = ancho * 0.6; ctx.stroke(path)
    ctx.globalAlpha = 0.95 * alfa; ctx.lineWidth = ancho * 0.8; ctx.setLineDash([]); ctx.stroke(path)
    ctx.restore()
  }

  // ---------- icons: one monoline stroke style, 24 grid ----------
  const ICONAS = {
    reproducir: '<path d="M8 5.5 19 12 8 18.5Z"/>',
    pausa: '<path d="M9 5.5v13M15 5.5v13"/>',
    repetir: '<path d="M4.5 12a7.5 7.5 0 1 0 2.3-5.4M4.5 3.8v3.4h3.4"/>',
    casa: '<path d="M4 11 12 4l8 7M6.5 9.2V20h11V9.2M10 20v-5h4v5"/>',
    auga: '<path d="M12 3.5c3.2 4 5.5 6.9 5.5 9.8A5.5 5.5 0 0 1 6.5 13.3C6.5 10.4 8.8 7.5 12 3.5Z"/>',
    sendeiro: '<path d="M7 20c1.5-4 8-4 6.5-8S18 4.5 18 4.5M5 8.5c2-1.6 3.4-2.2 5-2.4M13.6 17.9c1.8-.2 3.4-.8 5.4-2.4"/>',
    pista: '<path d="M5 19.5 9 4.5M19 19.5 15 4.5M8.2 8h7.6M7 13h10"/>',
    urbano: '<path d="M4 20V9l5-3.5V20M15 20V9l5 3.5V20M9 20V11h6M6.5 11.5v.01M6.5 15v.01M17.5 15v.01"/>',
    escaleiras: '<path d="M4 19.5h4v-4h4v-4h4v-4h4"/>',
    monte: '<path d="M3 19 10 6l4 7 2.5-4L21 19ZM8.5 12.5h4"/>',
    reloxo: '<circle cx="12" cy="12.5" r="7.5"/><path d="M12 8v4.8l3.2 2M9 2.5h6"/>',
    lingua: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 4 5.3 4 8.5s-1.4 6.1-4 8.5c-2.6-2.4-4-5.3-4-8.5s1.4-6.1 4-8.5Z"/>',
    frecha: '<path d="M15 5l-7 7 7 7"/>',
    peche: '<path d="M6 6l12 12M18 6L6 18"/>',
    facho: '<path d="M12 3c2 3.4 3.5 5.6 3.5 8a3.5 3.5 0 0 1-7 0C8.5 8.6 10 6.4 12 3ZM9.5 15.5 8 21l4-2 4 2-1.5-5.5"/>',
    ollo: '<path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.6"/>',
    gravado: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7.5"/><path d="M12 12 17 4.5"/>',
    bota: '<path d="M7 3.5v8.2c0 1.6-.7 2.3-2 3.1C3.8 15.6 3 16.6 3 18.2c0 1.3 1 2.3 2.3 2.3h9.4c2.6 0 4.3-1 5.6-3l1-1.6c.4-.7 0-1.4-.8-1.4h-3.6c-1.6 0-2.6-.7-3.4-2L11.9 9c-.5-.9-1.2-1.3-2.2-1.3H7Z"/>',
  }
  function icon(nome, tam = 24, cls = '') {
    return `<svg class="ic ${cls}" width="${tam}" height="${tam}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONAS[nome] ?? ''}</svg>`
  }
  /** Brand symbol: two rings, a radial groove and a cup mark. Works at 24 px. */
  function simbolo(tam = 24, cls = '') {
    return `<svg class="simbolo ${cls}" width="${tam}" height="${tam}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9.4"/><circle cx="12" cy="12" r="5.2"/><path d="M12 12 18.8 3.8"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/></svg>`
  }
  /** Ghamusino as a page icon: a quadruped with ears and tail, legible at 24 px. */
  function ghamusinoSVG(tam = 24, cls = '') {
    return `<svg class="gha ${cls}" width="${tam}" height="${tam}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.2 13.4c0-2.1 2.5-3.2 5.8-3.2s5.8 1.1 5.8 3.2-2.5 3.2-5.8 3.2-5.8-1.1-5.8-3.2Z"/><path d="M8.2 16.4v3.1M11.2 16.9v3M14.2 16.9v3M16.6 16.4v3.1"/><path d="M16.8 10.6l1.8-1.9"/><circle cx="19.5" cy="7.9" r="1.5"/><path d="M18.8 6.5 18 4.2M20.3 6.6l.9-2.2"/><path d="M6.4 11.6C4.6 11 3.6 9.6 4 7.7"/><circle cx="19.9" cy="7.7" r=".4" fill="currentColor" stroke="none"/></svg>`
  }

  // ---------- GLSL chunks (WebGL 1) ----------
  const GLSL = {
    comun: `
      #define PI 3.14159265
      float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      vec3 COR_GRANITO_ESC = vec3(0.553, 0.541, 0.533);
      vec3 COR_GRANITO_CLA = vec3(0.788, 0.749, 0.722);
      vec3 COR_LOUSA = vec3(0.169, 0.192, 0.220);
      vec3 COR_CREP = vec3(0.294, 0.376, 0.471);
      vec3 COR_FACHO = vec3(1.0, 0.851, 0.627);
      vec3 COR_LIQUE = vec3(0.890, 0.714, 0.169);
      float suaveG(float t){ return t * t * (3.0 - 2.0 * t); }
    `,
    /**
     * Soft self-shadow march against alturaEn(p) — p in world/page units,
     * heights scaled by amp. Returns 0..1 visibility.
     */
    marcha: `
      float marchaSombra(vec2 p, vec2 dir, float dist, float h0, float hLuz, float amp, int pasos, float suav){
        float vis = 1.0;
        float maxBloq = 0.0;
        for(int i = 1; i <= 12; i++){
          if(i > pasos) break;
          float f = float(i) / float(pasos);
          float dd = dist * (0.12 + 0.88 * f * f); // ease-out steps: fine near, coarse far
          float hs = alturaEn(p + dir * dd) * amp;
          float hz = mix(h0 * amp, hLuz, dd / max(dist, 0.001));
          float bloq = clamp((hs - hz) / (dd * 0.22 + suav), 0.0, 1.0);
          maxBloq = max(maxBloq, bloq * (1.0 - f * 0.55));
        }
        return clamp(1.0 - maxBloq * 1.25, 0.18, 1.0);
      }
    `,
  }

  // ---------- small shared helpers ----------
  /** Creates a repeating texture from a canvas. */
  function texCanvas(gl, cv, { repeat = true, mip = false } = {}) {
    const t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv)
    const wrap = repeat && cv.width === cv.height && (cv.width & (cv.width - 1)) === 0 ? gl.REPEAT : gl.CLAMP_TO_EDGE
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    if (mip && wrap === gl.REPEAT) gl.generateMipmap(gl.TEXTURE_2D)
    return t
  }
  /** Creates a LUMINANCE texture from bytes (npot → clamp). */
  function texBytes(gl, datos, w, h) {
    const t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, w, h, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, datos)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    return t
  }
  /** Fullscreen quad buffer + attribute binder. */
  function quad(gl) {
    return buffer(gl, new Float32Array([-1, -1, 3, -1, -1, 3]))
  }
  function pintarQuad(gl, prog, buf) {
    atributos(gl, prog, buf, [['aPos', 2]])
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  return {
    COR, azar, suave, limita, mestura, pasoSuave, ruidoFabrica, bakeGranito,
    puntear, puntearPath2D, camiño, tremer, motivos,
    ALFABETO, palabra, traducir, debuxarPalabraCtx,
    icon, simbolo, ghamusinoSVG, ICONAS,
    GLSL, texCanvas, texBytes, quad, pintarQuad,
  }
})()
