// Maqueta: shared WebGL architect's-model scene for boards 01 and 02.
// Depends on kit/datos.js, kit/modelos.js, kit/terrazas.js and kit/gl.js. Uses kit/foto.js (FOTO) only if present.
// Terraces come from kit/terrazas.js (watertight by construction): caps + walls per level line.
// World units: metres. X east, Y up (height * EX), Z south. Origin = square centre. x,z of terrazas are 0..1.
class Maqueta {
  static EX = 2
  static BASE = -9       // model bottom, metres
  static LIFT = 3        // ribbon lift over the running-max sheet line, metres

  constructor(canvas, opts = {}) {
    this.canvas = canvas
    this.gl = contexto(canvas)
    if (!this.gl) return
    const gl = this.gl
    this.EX = Maqueta.EX
    this.nG = opts.n ?? 256
    this.S = opts.step ?? 20
    this.lado = DATOS.lado; this.maxH = DATOS.max
    this.baseY = -2 * this.EX                    // foot of the coast wall, world
    this.cotas = [0.8]; this.altos = [0.42 * this.S * this.EX]
    this.K = Math.ceil(this.maxH / this.S)
    for (let k = 1; k <= this.K; k++) { this.cotas.push(k * this.S); this.altos.push(k * this.S * this.EX) }
    const b = atob(DATOS.relevo), H0 = new Float32Array(b.length)
    for (let i = 0; i < b.length; i++) H0[i] = (b.charCodeAt(i) / 255) * this.maxH
    this.H0 = H0; this.n0 = DATOS.n
    this.liña = DATOS.ruta.liña; this.paso = DATOS.ruta.paso; this.FIN = (this.liña.length - 1) * this.paso
    this.H = grella((x, y) => this.alturaBases(x, y), this.nG, opts.sigma ?? 1.6)
    this._cacheMalla = new Map()
    this.ghaPiv = new Float32Array(40)
    const T = terrazas(this.H, this.nG, this.cotas, this.altos, this.baseY)
    this._buildLand(T)
    this._buildSea()
    this._buildProps()
    this._buildRibbon()
    this._buildGhamusino()
    this._buildClouds()
    this._buildTable()
    this._buildFoto()
    this.relTex = texturaRelevo(gl)
    this.cam = { yaw: -0.62, pitch: 0.52, dist: 13000, tx: 0, ty: 260, tz: 0 }
    this.vp = new Float32Array(16); this.eye = [0, 0, 0]
    this._cloudPos = new Float32Array(16)
    this.gha = null
    this.fotoT = 0
    this.ribW = 1
    this.propK = 1
    this.css = [1, 1]
    this.deriv = !!gl.getExtension('OES_standard_derivatives')
    this.tris = { land: this.trisLand || 0, props: this.trisProps || 0, foto: this.trisFoto || 0, rib: this.ribN / 3, sea: this.seaN / 3 }
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL)
    gl.clearColor(0, 0, 0, 0)
  }

  // ---------- height field with flat pads under the landmarks ----------
  rawAt(x, y) {
    const n = this.n0, u = Math.min(Math.max(x, 0), 1) * (n - 1), v = Math.min(Math.max(y, 0), 1) * (n - 1)
    const i = Math.min(u | 0, n - 2), j = Math.min(v | 0, n - 2), a = u - i, c = v - j, k = j * n + i, H = this.H0
    return (H[k] * (1 - a) + H[k + 1] * a) * (1 - c) + (H[k + n] * (1 - a) + H[k + n + 1] * a) * c
  }
  alturaBases(x, y) {
    let h = this.rawAt(x, y)
    for (const p of this._padsList()) {
      const d = Math.hypot(x - p.x, y - p.y) * this.lado
      if (d > p.R + p.F) continue
      const w = d <= p.R ? 1 : 1 - (d - p.R) / p.F
      h += (p.z - h) * Math.min(1, w * 1.4)
    }
    return h
  }
  /** Where the landmark of a history point stands: beside the route, on the left of travel. */
  sitio(p) {
    const k = Math.min(this.liña.length - 2, Math.round(p.d / this.paso)), A = this.liña[k], B = this.liña[k + 1]
    const dx = B[0] - A[0], dy = B[1] - A[1], l = (p.id === 'outeiro-dos-lameiros' ? 78 : 46) / this.lado / (Math.hypot(dx, dy) || 1)
    return [p.x + dy * l, p.y - dx * l]
  }
  _padsList() {
    if (this._pads) return this._pads
    this._pads = DATOS.puntos.filter((q) => q.tipo === 'historia').map((p) => {
      const k = Math.min(this.liña.length - 1, Math.round(p.d / this.paso))
      const alt = this.liña[k][2], [x, y] = this.sitio(p)
      return { x: (x + p.x) / 2, y: (y + p.y) / 2, z: Math.max(this.S, Math.round(alt / this.S) * this.S) + this.S * 0.3, R: p.id === 'outeiro-dos-lameiros' ? 135 : 85, F: 30 }
    })
    return this._pads
  }
  /** Bilinear height (metres) of the working grid. */
  hAt(x, y) {
    const n = this.nG, u = Math.min(Math.max(x, 0), 1) * (n - 1), v = Math.min(Math.max(y, 0), 1) * (n - 1)
    const i = Math.min(u | 0, n - 2), j = Math.min(v | 0, n - 2), a = u - i, c = v - j, k = j * n + i, H = this.H
    return (H[k] * (1 - a) + H[k + 1] * a) * (1 - c) + (H[k + n] * (1 - a) + H[k + n + 1] * a) * c
  }
  /** World Y of the sheet top under a height (base under the coast). */
  nivel(h) { return nivelEn(h, this.cotas, this.altos, this.baseY) }
  groundY(x, y) { return this.nivel(this.hAt(x, y)) }
  wx(x) { return (x - 0.5) * this.lado }
  wz(y) { return (y - 0.5) * this.lado }

  static paint(m) {
    const A = [
      [0, 0.910, 0.847, 0.639], [70, 0.659, 0.804, 0.290], [150, 0.549, 0.761, 0.294],
      [230, 0.373, 0.659, 0.306], [330, 0.247, 0.541, 0.298], [430, 0.322, 0.522, 0.361],
      [500, 0.488, 0.431, 0.588], [560, 0.604, 0.510, 0.675], [610, 0.745, 0.726, 0.780],
      [660, 0.808, 0.816, 0.844],
    ]
    m = Math.min(Math.max(m, 0), 660)
    for (let k = 1; k < A.length; k++) if (m <= A[k][0] || k === A.length - 1) {
      const t = (m - A[k - 1][0]) / (A[k][0] - A[k - 1][0]), a = A[k - 1], c = A[k]
      return [a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t, a[3] + (c[3] - a[3]) * t]
    }
  }
  /** Flat map of the real terrain in card colours with the route on it: what is shown without WebGL. */
  static plano(lado = 768) {
    const c = document.createElement('canvas'); c.width = c.height = lado
    const x = c.getContext('2d')
    x.fillStyle = '#1767A6'; x.fillRect(0, 0, lado, lado)
    const p = lado / 256
    for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
      const h = altura((i + 0.5) / 256, (j + 0.5) / 256)
      if (h > 0.8) { x.fillStyle = Maqueta.hex(Math.floor(h / 25) * 25 + 1); x.fillRect(i * p, j * p, p + 0.5, p + 0.5) }
    }
    x.lineJoin = x.lineCap = 'round'
    for (const [cor, w] of [['#12303B', 9], ['#FFD21E', 5]]) {
      x.strokeStyle = cor; x.lineWidth = w * lado / 768; x.beginPath()
      for (const q of DATOS.ruta.liña) x.lineTo(q[0] * lado, q[1] * lado)
      x.stroke()
    }
    return c
  }
  static hex(m) { const c = Maqueta.paint(m); return '#' + c.map((v) => Math.round(Math.min(1, v) * 255).toString(16).padStart(2, '0')).join('') }

  // ---------- land from terrazas ----------
  _buildLand(T) {
    const EX = this.EX, lado = this.lado, S = this.S
    const f = [] // pos3 nor3 col3 wall2(t, drop) lvl1 = 12
    const core = (c) => [c[0] + (0.97 - c[0]) * 0.22, c[1] + (0.94 - c[1]) * 0.22, c[2] + (0.86 - c[2]) * 0.22]
    const tap = T.tapas, mur = T.muros
    for (let i = 0; i < tap.length; i += 4) {
      const k = tap[i + 3], col = Maqueta.paint(this.altos[k] / EX)
      f.push((tap[i] - 0.5) * lado, tap[i + 1], (tap[i + 2] - 0.5) * lado, 0, 1, 0, col[0], col[1], col[2], 1, 0, k)
    }
    for (let i = 0; i < mur.length; i += 7) {
      const k = mur[i + 5], v = mur[i + 6]
      const y0 = k > 0 ? this.altos[k - 1] : this.baseY
      const drop = (this.altos[k] - y0) / EX
      const col = core(Maqueta.paint(this.altos[k] / EX))
      f.push((mur[i] - 0.5) * lado, mur[i + 1], (mur[i + 2] - 0.5) * lado, mur[i + 3], 0.10, mur[i + 4], col[0], col[1], col[2], v, drop, k)
    }
    // the four cut sides of the model, from the border rows of H
    const n = this.nG, BASET = Maqueta.BASE * EX
    const sideWall = (x1, z1, x2, z2, h1, h2, nrm) => {
      const y1 = h1 > this.cotas[0] ? this.nivel(h1) : 0, y2 = h2 > this.cotas[0] ? this.nivel(h2) : 0
      const sea = h1 <= this.cotas[0] && h2 <= this.cotas[0]
      const col = sea ? [0.30, 0.52, 0.68] : core(Maqueta.paint((y1 + y2) / 2 / EX))
      const d1 = (y1 - BASET) / EX, d2 = (y2 - BASET) / EX
      const V = (x, z, y, t, d) => f.push(x, y, z, nrm[0], nrm[1], nrm[2], col[0], col[1], col[2], t, d, 0)
      V(x1, z1, y1, 1, d1); V(x2, z2, y2, 1, d2); V(x2, z2, BASET, 0, d2)
      V(x1, z1, y1, 1, d1); V(x2, z2, BASET, 0, d2); V(x1, z1, BASET, 0, d1)
    }
    const X = (i) => (i / (n - 1) - 0.5) * lado, Z = (j) => (j / (n - 1) - 0.5) * lado
    for (let i = 0; i < n - 1; i++) {
      sideWall(X(i), Z(0), X(i + 1), Z(0), this.H[i], this.H[i + 1], [0, 0, -1])
      sideWall(X(i), Z(n - 1), X(i + 1), Z(n - 1), this.H[(n - 1) * n + i], this.H[(n - 1) * n + i + 1], [0, 0, 1])
      sideWall(X(0), Z(i), X(0), Z(i + 1), this.H[i * n], this.H[(i + 1) * n], [-1, 0, 0])
      sideWall(X(n - 1), Z(i), X(n - 1), Z(i + 1), this.H[i * n + n - 1], this.H[(i + 1) * n + n - 1], [1, 0, 0])
    }
    this.landBuf = this._mkBuf(f)
    this.landN = f.length / 12
    this.landFields = [['aPos', 3], ['aNor', 3], ['aCol', 3], ['aWall', 2], ['aLvl', 1]]
    this.trisLand = f.length / 12 / 3
  }

  // ---------- sea: sheet + depth rings from terrazas on the blurred field ----------
  _buildSea() {
    const lado = this.lado, EX = this.EX
    const f = [] // pos3 nor3 col3 foam1 = 10
    const up = [0, 1, 0]
    const h2 = lado / 2, deep = [0.090, 0.404, 0.651]
    const quad = (p1, p2, p3, p4, col, foam) => {
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const p = [p1, p2, p3, p4][k]
        f.push(p[0], p[1], p[2], up[0], up[1], up[2], col[0], col[1], col[2], foam)
      }
    }
    quad([-h2, -3, -h2], [-h2, -3, h2], [h2, -3, h2], [h2, -3, -h2], deep, 0)
    this.seaPlaneN = f.length / 10
    // depth rings follow the same coast: terrazas on the blurred field, low thresholds
    const Hs = suavizar(this.H, this.nG, 5)
    const cot2 = [0.4, 1.2, 2.6, 4.5], alt2 = [0.8, 1.6, 2.4, 3.2]
    const T2 = terrazas(Hs, this.nG, cot2, alt2, -3)
    const ringCol = [[0.117, 0.470, 0.686], [0.184, 0.561, 0.769], [0.486, 0.769, 0.863]]
    const pushV = (x, z, y, col, foam) => f.push((x - 0.5) * lado, y, (z - 0.5) * lado, up[0], up[1], up[2], col[0], col[1], col[2], foam)
    for (let i = 0; i < T2.tapas.length; i += 4) {
      const k = T2.tapas[i + 3]
      if (k > 2) continue
      pushV(T2.tapas[i], T2.tapas[i + 2], T2.tapas[i + 1], ringCol[k], k === 2 ? 1 : 0)
    }
    for (let i = 0; i < T2.muros.length; i += 7) {
      const k = T2.muros[i + 5]
      if (k > 2) continue
      const col = ringCol[k].map((v) => v * 0.8)
      f.push((T2.muros[i] - 0.5) * lado, T2.muros[i + 1], (T2.muros[i + 2] - 0.5) * lado, T2.muros[i + 3], 0.2, T2.muros[i + 4], col[0], col[1], col[2], 0)
    }
    this.seaBuf = this._mkBuf(f)
    this.seaN = f.length / 10
    this.seaFields = [['aPos', 3], ['aNor', 3], ['aCol', 3], ['aFoam', 1]]
  }

  /** One soft shadow of the island on the table: blurred land mass, sampled with a sun offset. */
  _bil(H, n, x, y) {
    const u = Math.min(Math.max(x, 0), 1) * (n - 1), v = Math.min(Math.max(y, 0), 1) * (n - 1)
    const i = Math.min(u | 0, n - 2), j = Math.min(v | 0, n - 2), a = u - i, c = v - j, k = j * n + i
    return (H[k] * (1 - a) + H[k + 1] * a) * (1 - c) + (H[k + n] * (1 - a) + H[k + n + 1] * a) * c
  }

  // ---------- props from MODELOS ----------
  _malla(nome, partes, cores) {
    const key = nome + (cores ? JSON.stringify(cores) : '')
    let m = this._cacheMalla.get(key)
    if (!m) {
      const arr = malla(partes, cores || {})
      let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, minZ = 1e9, maxZ = -1e9
      for (let k = 0; k < arr.length; k += 9) {
        minX = Math.min(minX, arr[k]); maxX = Math.max(maxX, arr[k])
        minY = Math.min(minY, arr[k + 1]); maxY = Math.max(maxY, arr[k + 1])
        minZ = Math.min(minZ, arr[k + 2]); maxZ = Math.max(maxZ, arr[k + 2])
      }
      m = { arr, minX, maxX, minY, maxY, minZ, maxZ }
      this._cacheMalla.set(key, m)
    }
    return m
  }
  _put(f, m, { X, Y, Z, yaw = 0, ph = 0.5, target = 10, ex = 1, fit = 'h', leg = [-99, -99] }) {
    let s = fit === 'w' ? target / Math.max(1e-6, m.maxX - m.minX) : target / Math.max(1e-6, m.maxY - m.minY)
    if (fit === 'w' && (m.maxZ - m.minZ) > (m.maxX - m.minX)) { yaw += Math.PI / 2; s = target / (m.maxZ - m.minZ) }
    const c = Math.cos(yaw), sn = Math.sin(yaw)
    const a = m.arr
    for (let t = 0; t < a.length; t += 9) {
      const lx = a[t] * s, ly = (a[t + 1] - m.minY) * s, lz = a[t + 2] * s
      const nx = a[t + 3], ny = a[t + 4], nz = a[t + 5]
      f.push(X + lx * c - lz * sn, Y + ly, Z + lx * sn + lz * c,
        nx * c - nz * sn, ny, nx * sn + nz * c,
        a[t + 6], a[t + 7], a[t + 8], X, Y, Z, ex, ph, leg[0], leg[1])
    }
  }

  _buildProps() {
    const EX = this.EX, EPS = Maqueta.EPS, lado = this.lado
    const fP = [], fL = []
    const rnd = (() => { let s = 20240607; return () => (s = (s * 16807) % 2147483647) / 2147483647 })()
    const dens = (typeof innerWidth === 'undefined' || innerWidth >= 700) ? 1 : 0.3
    const disc = (f, cx, cz, y, r, ph) => {
      const col = [0.16, 0.26, 0.22], ox = 0.3 * r, oz = 0.34 * r
      for (let k = 0; k < 6; k++) {
        const a1 = (k / 6) * Math.PI * 2, a2 = ((k + 1) / 6) * Math.PI * 2
        for (const p of [[cx + ox, y, cz + oz], [cx + ox + Math.cos(a1) * r, y, cz + oz + Math.sin(a1) * r * 0.85], [cx + ox + Math.cos(a2) * r, y, cz + oz + Math.sin(a2) * r * 0.85]])
          f.push(p[0], p[1], p[2], 0, 1, 0, col[0], col[1], col[2], cx, y, cz, 1, ph, -99, -99)
      }
    }
    const nm = 210, rm = new Uint8Array(nm * nm)
    for (const [x, y] of this.liña) {
      const gi = Math.round(x * (nm - 1)), gj = Math.round(y * (nm - 1))
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = gi + di, jj = gj + dj
        if (ii >= 0 && ii < nm && jj >= 0 && jj < nm) rm[jj * nm + ii] = 1
      }
    }
    const onRoute = (x, y) => {
      const ii = Math.round(x * (nm - 1)), jj = Math.round(y * (nm - 1))
      return ii < 0 || ii >= nm || jj < 0 || jj >= nm ? 1 : rm[jj * nm + ii]
    }
    const slope = (x, y) => { const e = 0.006; return Math.max(Math.abs(this.hAt(x + e, y) - this.hAt(x - e, y)), Math.abs(this.hAt(x, y + e) - this.hAt(x, y - e))) / (2 * e * lado) }
    const groundOf = (x, y) => { const h = this.hAt(x, y); return h <= this.cotas[0] ? null : this.nivel(h) + 0.4 }
    const grove = (x, y) => 0.7 + 0.3 * Math.max(0, Math.sin(x * 21.7) * Math.sin(y * 17.3 + 1.2) * 0.5 + 0.5 + 0.5 * Math.sin((x + y) * 9.1))
    const PINO = [{ pino: [0.20, 0.50, 0.30] }, { pino: [0.26, 0.56, 0.34] }, { pino: [0.17, 0.45, 0.27] }]
    const ARBORE = [{ folla: [0.42, 0.68, 0.34] }, { folla: [0.36, 0.62, 0.30] }, { folla: [0.48, 0.72, 0.36] }]
    const G = Math.round(74 * (dens === 1 ? 1 : 0.7))
    for (let jj = 0; jj < G; jj++) for (let ii = 0; ii < G; ii++) {
      const x = (ii + 0.15 + rnd() * 0.7) / G, y = (jj + 0.15 + rnd() * 0.7) / G
      const h = this.hAt(x, y)
      if (h < 26 || h > 548 || onRoute(x, y) || slope(x, y) > 0.9) continue
      if (this._padsList().some((q) => Math.hypot(x - q.x, y - q.y) * lado < q.R + 60)) continue
      const townD = Math.hypot(x - 0.52458, y - 0.2354) * lado
      let p = (h < 95 ? 0.2 : h < 430 ? 0.9 : h < 520 ? 0.5 : 0.05) * grove(x, y)
      if (townD < 340) p *= 0.10
      if (rnd() > p * dens) continue
      const gy = groundOf(x, y); if (gy === null) continue
      const X0 = this.wx(x), Z0 = this.wz(y), ph = (x * 7.3 + y * 11.1) % 1
      if (h > 250 ? rnd() < 0.82 : rnd() < 0.38) {
        const m = this._malla('pino', MODELOS.pino, PINO[(rnd() * 3) | 0])
        const target = 20 + rnd() * 12
        disc(fP, X0, Z0, gy + 0.2, target * 0.16, ph)
        this._put(fP, m, { X: X0, Y: gy, Z: Z0, yaw: rnd() * 6.28, ph, target, ex: 2.5 })
      } else {
        const m = this._malla('arb', MODELOS.arbore, ARBORE[(rnd() * 3) | 0])
        const target = 12 + rnd() * 7
        disc(fP, X0, Z0, gy + 0.2, target * 0.2, ph)
        this._put(fP, m, { X: X0, Y: gy, Z: Z0, yaw: rnd() * 6.28, ph, target, ex: 2.5 })
      }
    }
    const CASAS = [{ tella: [0.941, 0.408, 0.235] }, { tella: [0.847, 0.349, 0.196] }, { branco: [0.929, 0.906, 0.847] }]
    const casa = (x, y, yawBase) => {
      const gy = groundOf(x, y)
      if (gy === null || this.hAt(x, y) < 4 || onRoute(x, y)) return
      const target = 7.5 + rnd() * 3.5
      const m = this._malla('casa', MODELOS.casa, CASAS[(rnd() * 3) | 0])
      disc(fP, this.wx(x), this.wz(y), gy + 0.2, target * 0.6, 0.999)
      this._put(fP, m, { X: this.wx(x), Y: gy, Z: this.wz(y), yaw: yawBase + (rnd() - 0.5) * 0.7, ph: 0.999, target, ex: 5 })
    }
    const LI = this.liña, tramos = DATOS.tramos
    for (let k = 1; k < LI.length - 1; k++) {
      const d = k * this.paso
      const tipo = (tramos.find((t2) => d <= t2.ata) ?? tramos.at(-1)).tipo
      if (tipo !== 'urbano' || rnd() > 0.5 * dens) continue
      const [x, y] = LI[k], nx = LI[k + 1], pv = LI[k - 1]
      const dx = nx[0] - pv[0], dy = nx[1] - pv[1], L = Math.hypot(dx, dy) || 1
      const side = rnd() < 0.5 ? 1 : -1, off = (16 + rnd() * 26) / lado
      casa(x + (-dy / L) * off * side + (rnd() - 0.5) * 0.003, y + (dx / L) * off * side + (rnd() - 0.5) * 0.003, Math.atan2(-dy, dx) + (side > 0 ? 0 : Math.PI))
    }
    for (let k = 0; k < Math.round(90 * dens); k++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.033
      casa(0.52458 + Math.cos(a) * r, 0.2354 + Math.sin(a) * r, rnd() * 6.28)
    }
    { // Monterreal
      const cx = 0.52753, cy = 0.14544, N = 13, pts = []
      for (let k = 0; k < N; k++) {
        const a = (k / N) * Math.PI * 2 + 0.22, r = (148 + rnd() * 58) / lado
        const x = cx + Math.cos(a) * r * 1.22, y = cy + Math.sin(a) * r
        if (this.hAt(x, y) < 2.5) continue
        pts.push([x, y])
      }
      const mMuro = this._malla('muro', MODELOS.muro), mTorre = this._malla('torre', MODELOS.torre)
      for (let k = 0; k < pts.length; k++) {
        const A = pts[k], B = pts[(k + 1) % pts.length]
        if (this.hAt(A[0], A[1]) < 2.5 || this.hAt(B[0], B[1]) < 2.5) continue
        const X1 = this.wx(A[0]), Z1 = this.wz(A[1]), X2 = this.wx(B[0]), Z2 = this.wz(B[1])
        const Lw = Math.hypot(X2 - X1, Z2 - Z1), yaw = Math.atan2(Z2 - Z1, X2 - X1)
        const sProbe = 9 / Math.max(0.1, mMuro.maxY - mMuro.minY)
        const lenProbe = sProbe * Math.max(mMuro.maxX - mMuro.minX, mMuro.maxZ - mMuro.minZ)
        const tiles = Math.max(1, Math.round(Lw / Math.max(1, lenProbe * 0.9)))
        for (let t2 = 0; t2 < tiles; t2++) {
          const fr = (t2 + 0.5) / tiles
          const x = A[0] + (B[0] - A[0]) * fr, y = A[1] + (B[1] - A[1]) * fr
          const gy = groundOf(x, y); if (gy === null) continue
          this._put(fL, mMuro, { X: this.wx(x), Y: gy, Z: this.wz(y), yaw, ph: 0.999, target: Lw / tiles, fit: 'w', ex: 2 })
        }
        if (k % 4 === 0) {
          const gy = groundOf(A[0], A[1]); if (gy === null) continue
          disc(fL, this.wx(A[0]), this.wz(A[1]), gy + 0.2, 9, 0.999)
          this._put(fL, mTorre, { X: this.wx(A[0]), Y: gy, Z: this.wz(A[1]), yaw: yaw + 0.4, ph: 0.999, target: 17, ex: 5 })
        }
      }
    }
    const landmark = (nome, partes, id, target, yaw, cores, ex) => {
      const [px, py] = this.sitio(DATOS.puntos.find((p) => p.id === id))
      const gy = groundOf(px, py); if (gy === null) return null
      const m = this._malla(nome, partes, cores)
      disc(fL, this.wx(px), this.wz(py), gy + 0.2, target * 0.22, 0.998)
      this._put(fL, m, { X: this.wx(px), Y: gy, Z: this.wz(py), yaw, ph: 0.998, target, ex })
      return m
    }
    { const x = 0.4399, y = 0.2038; landmark('virxe', MODELOS.virxe, 'virxe-da-rocha', 17, Math.atan2(-(0.10 - y), 0.42 - x), { branco: [0.96, 0.952, 0.91], granito: [0.93, 0.925, 0.89], granito_claro: [0.97, 0.965, 0.93] }, 10) }
    
    landmark('cruceiro', MODELOS.cruceiro, 'santisima-trindade', 8.5, 0.5, null, 14)
    {
      
      const [px, py] = this.sitio(DATOS.puntos.find((p) => p.id === 'outeiro-dos-lameiros'))
      const mP = landmark('petro', MODELOS.petro, 'outeiro-dos-lameiros', 6.5, -0.4, { granito: [0.60, 0.585, 0.58] }, 8)
      if (mP) this._engrave(fL, mP, this.wx(px), this.wz(py), px, py, 6.5, -0.4, 8)
      const mPen = this._malla('penedo', MODELOS.penedo, { granito: [0.60, 0.585, 0.58] })
      for (let k = 0; k < 9; k++) {
        const a = rnd() * Math.PI * 2, r = (62 + rnd() * 60) / lado
        const qx = px + Math.cos(a) * r, qy = py + Math.sin(a) * r
        const gy = groundOf(qx, qy); if (gy === null) continue
        const target = 2.6 + rnd() * 4.6
        disc(fL, this.wx(qx), this.wz(qy), gy + 0.2, target * 0.5, 0.997)
        this._put(fL, mPen, { X: this.wx(qx), Y: gy, Z: this.wz(qy), yaw: rnd() * 6.28, ph: 0.997, target, ex: 3 })
      }
    }
    { const mF = this._malla('fonte', MODELOS.fonte)
      for (const p of DATOS.puntos.filter((q) => q.tipo === 'auga')) {
        const k = Math.min(LI.length - 2, Math.round(p.d / this.paso))
        const A = LI[k], B = LI[k + 1]
        const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1
        const side = rnd() < 0.5 ? 1 : -1, off = 14 / lado
        const px = p.x + (-dy / L) * off * side, py = p.y + (dx / L) * off * side
        const gy = groundOf(px, py); if (gy === null) continue
        this._put(fL, mF, { X: this.wx(px), Y: gy, Z: this.wz(py), yaw: Math.atan2(-dy, dx), ph: 0.998, target: 3.2, ex: 2 })
      } }
    { const mD = this._malla('dorna', MODELOS.dorna)
      for (const [x0, y0] of [[0.452, 0.128], [0.471, 0.111], [0.431, 0.164], [0.490, 0.100], [0.461, 0.146]]) {
        let x = x0, y = y0
        if (this.hAt(x, y) > EPS) { x += 0.013; y += 0.009 }
        if (this.hAt(x, y) > EPS) continue
        this._put(fP, mD, { X: this.wx(x), Y: 0.6, Z: this.wz(y), yaw: rnd() * 6.28, ph: 0.995, target: 7.5, ex: 8 })
      } }
    this.propBuf = this._mkBuf(fP); this.propN = fP.length / 16
    this.lmBuf = this._mkBuf(fL); this.lmN = fL.length / 16
    this.propFields = [['aPos', 3], ['aNor', 3], ['aCol', 3], ['aBase', 3], ['aEx', 1], ['aPh', 1], ['aLeg', 2]]
    this.trisProps = (fP.length + fL.length) / 16 / 3
  }

  _engrave(f, m, X0, Z0, px, py, target, yaw, ex) {
    const EX = this.EX, gy = this.groundY(px, py)
    const s = target / Math.max(1e-6, m.maxY - m.minY) // same base scale as _put; the shader applies aEx to both
    const c = Math.cos(yaw), sn = Math.sin(yaw)
    let cx = 0, cy2 = 0, cz = 0, nx = 0, ny = 0, nz = 0, cnt = 0
    const a = m.arr
    for (let t = 0; t < a.length; t += 9) {
      if (Math.abs(a[t + 4] - 0.978) > 0.008) continue // only the flat face, cut at 12 degrees
      const lx = a[t] * s, ly = (a[t + 1] - m.minY) * s, lz = a[t + 2] * s
      cx += X0 + lx * c - lz * sn; cy2 += gy + ly; cz += Z0 + lx * sn + lz * c
      nx += a[t + 3] * c - a[t + 5] * sn; ny += a[t + 4]; nz += a[t + 3] * sn + a[t + 5] * c
      cnt++
    }
    if (!cnt) return
    cx /= cnt; cy2 /= cnt; cz /= cnt
    const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl
    cy2 += 0.3 * EX
    let ax = [1, 0, 0]
    if (Math.abs(nx) > 0.8) ax = [0, 0, 1]
    const u = V.norm([ax[1] * nz - ax[2] * ny, ax[2] * nx - ax[0] * nz, ax[0] * ny - ax[1] * nx])
    const v = [ny * u[2] - nz * u[1], nz * u[0] - nx * u[2], nx * u[1] - ny * u[0]]
    const INK = [0.30, 0.32, 0.36]
    const P = (du, dv) => [cx + u[0] * du + v[0] * dv, cy2 + u[1] * du + v[1] * dv, cz + u[2] * du + v[2] * dv]
    const bar = (du, dv, len, wid, ang) => {
      const ca = Math.cos(ang), sa = Math.sin(ang), hw = wid / 2
      const p1 = P(du - ca * len / 2 + sa * hw, dv - sa * len / 2 - ca * hw)
      const p2 = P(du + ca * len / 2 + sa * hw, dv + sa * len / 2 - ca * hw)
      const p3 = P(du + ca * len / 2 - sa * hw, dv + sa * len / 2 + ca * hw)
      const p4 = P(du - ca * len / 2 - sa * hw, dv - sa * len / 2 + ca * hw)
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const p = [p1, p2, p3, p4][k]
        f.push(p[0], p[1], p[2], nx, ny, nz, INK[0], INK[1], INK[2], X0, gy, Z0, ex, 0.997, -99, -99)
      }
    }
    const ring = (du, dv, r, wid) => {
      const N = 26
      for (let k = 0; k < N; k++) {
        const a1 = (k / N) * Math.PI * 2, a2 = ((k + 1) / N) * Math.PI * 2
        bar(du + Math.cos((a1 + a2) / 2) * r, dv + Math.sin((a1 + a2) / 2) * r, 2 * Math.PI * r / N * 1.12, wid, (a1 + a2) / 2 + Math.PI / 2)
      }
    }
    const R = (m.maxX - m.minX) * s * 0.40
    ring(-R * 0.42, -R * 0.12, R * 0.12, 0.5); ring(-R * 0.42, -R * 0.12, R * 0.22, 0.5); ring(-R * 0.42, -R * 0.12, R * 0.32, 0.5)
    bar(-R * 0.42, -R * 0.12, 1, 1, 0); bar(-R * 0.20, -R * 0.02, R * 0.42, 0.5, 0.42)
    // a small herd walking one way: back and neck, four legs, tail, antlers
    const cervo = (x, y, k) => {
      const t = (dx, dy, len, ang, w = 0.55) => bar(x + dx * k, y + dy * k, len * k, w, ang)
      t(0, 0, 0.34, 0.05, 0.8); t(0.20, 0.08, 0.16, 0.9, 0.7); t(0.28, 0.14, 0.09, -0.25)
      for (const lx of [-0.14, -0.08, 0.09, 0.15]) t(lx, -0.10, 0.17, Math.PI / 2 + lx * 0.7)
      t(-0.19, 0.03, 0.07, 2.4); t(0.24, 0.24, 0.15, 1.25, 0.4); t(0.29, 0.24, 0.08, 0.5, 0.35); t(0.21, 0.27, 0.08, 2.3, 0.35)
    }
    cervo(R * 0.16, R * 0.30, R * 0.95); cervo(R * 0.52, R * 0.04, R * 0.8); cervo(R * 0.12, -R * 0.26, R * 0.75); cervo(R * 0.50, -R * 0.38, R * 0.55); cervo(-R * 0.30, R * 0.42, R * 0.55)
  }

  // ---------- ghamusino ----------
  _buildGhamusino() {
    const GJ = {
      corpo: [0, -1], barriga: [0, -1], cabeza: [7, -1], nariz: [7, -1], ollos: [7, -1], cellas: [7, -1], cornos: [7, -1],
      orella_e: [8, 7], orella_d: [9, 7], pata_de: [1, -1], pata_dd: [2, -1], pata_te: [3, -1], pata_td: [4, -1],
      rabo: [5, -1], borla: [6, 5],
    }
    const f = []
    for (const nome of Object.keys(GJ)) {
      const partes = GHAMUSINO[nome]
      if (!partes) continue
      const m = this._malla('gha.' + nome, partes)
      const a = m.arr, leg = GJ[nome]
      for (let t = 0; t < a.length; t += 9)
        f.push(a[t], a[t + 1], a[t + 2], a[t + 3], a[t + 4], a[t + 5], a[t + 6], a[t + 7], a[t + 8], 0, 0, 0, 1, 0.93, leg[0], leg[1])
    }
    this.ghaBuf = this._mkBuf(f)
    this.ghaN = f.length / 16
    this.ghaFields = [['aPos', 3], ['aNor', 3], ['aCol', 3], ['aBase', 3], ['aEx', 1], ['aPh', 1], ['aLeg', 2]]
    const P = PIVOTES
    this.pivBase = [[0, 0, 0], P.pata_de, P.pata_dd, P.pata_te, P.pata_td, P.rabo, [-0.87, 1.60, 0], P.cabeza, P.orella_e, P.orella_d]
    for (let k = 0; k < 10; k++) {
      this.ghaPiv[k * 4] = this.pivBase[k][0]; this.ghaPiv[k * 4 + 1] = this.pivBase[k][1]
      this.ghaPiv[k * 4 + 2] = this.pivBase[k][2]; this.ghaPiv[k * 4 + 3] = 0
    }
  }
  setGhamusino(d, visible, ph = 0, slope = 0, scale = 10) {
    this.gha = { d: Math.min(Math.max(d, 0), this.FIN), visible, ph, slope, scale }
    const pv = this.ghaPiv, mov = visible ? 1 : 0
    const A = 0.52 * mov
    const s1 = Math.sin(ph), s2 = Math.sin(ph + Math.PI)
    pv[1 * 4 + 3] = s1 * A; pv[4 * 4 + 3] = s1 * A
    pv[2 * 4 + 3] = s2 * A; pv[3 * 4 + 3] = s2 * A
    pv[7 * 4 + 3] = 0.05 + 0.09 * Math.sin(ph * 0.5 + 0.8) * mov
    pv[8 * 4 + 3] = 0.20 + 0.34 * Math.sin(ph * 0.5 - 0.7) * mov
    pv[9 * 4 + 3] = 0.20 + 0.34 * Math.sin(ph * 0.5 - 1.0) * mov
    pv[5 * 4 + 3] = 0.10 + 0.30 * Math.sin(ph * 0.5 - 1.2) * mov
    pv[6 * 4 + 3] = 0.42 * Math.sin(ph * 0.5 - 2.0) * mov
  }

  // ---------- ribbon: Catmull-Rom plan curve, smoothed running-max height, mitred joints ----------
  _buildRibbon() {
    const EX = this.EX, S = this.S, lado = this.lado
    const f = [] // aC3 aL2 aSgn1 aDrop1 aY2 1 aS1 aCol3 = 12
    const GOR = [1.0, 0.824, 0.118], SIDE = [0.60, 0.47, 0.06]
    const half = 12.5, drop = (S * 1.5 + 4)
    this.ribDrop = drop * EX
    const emit = (cx, cz, y, lat, sgn, dr, y2, s, col) =>
      f.push(cx, y, cz, lat[0], lat[1], sgn, dr, y2, s, col[0], col[1], col[2])
    // Catmull-Rom through the route points, resampled every ~8 m
    const CP = this.liña.map((p) => [(p[0] - 0.5) * lado, (p[1] - 0.5) * lado])
    const cr = (p0, p1, p2, p3, t) => {
      const t2 = t * t, t3 = t2 * t
      return [
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]
    }
    const raw = [], ds = [] // ds is the route distance used by the profile, not the length of the drawn curve
    for (let i = 0; i < CP.length - 1; i++) {
      const p0 = CP[Math.max(0, i - 1)], p1 = CP[i], p2 = CP[i + 1], p3 = CP[Math.min(CP.length - 1, i + 2)]
      const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1])
      const m = Math.max(2, Math.round(len / 8))
      for (let k = 0; k < m; k++) { raw.push(cr(p0, p1, p2, p3, k / m)); ds.push((i + k / m) * this.paso) }
    }
    raw.push(CP.at(-1)); ds.push(this.FIN)
    // smoothed direction
    const win = Math.max(2, Math.round(60 / 8 / 2))
    const sm = (arr) => arr.map((_, i) => {
      let s = 0, c = 0
      for (let k = -win; k <= win; k++) { const j = Math.min(arr.length - 1, Math.max(0, i + k)); s += arr[j]; c++ }
      return s / c
    })
    const dirX = sm(raw.map((p, i) => (raw[Math.min(raw.length - 1, i + 1)][0] - raw[Math.max(0, i - 1)][0])))
    const dirY = sm(raw.map((p, i) => (raw[Math.min(raw.length - 1, i + 1)][1] - raw[Math.max(0, i - 1)][1])))
    // highest sheet under the whole width of the ribbon, so the uphill edge never sinks
    const nivM = raw.map((p, i) => {
      const L = Math.hypot(dirX[i], dirY[i]) || 1
      return Math.max(...[-22, -11, 0, 11, 22].map((o) => this.nivel(this.hAt((p[0] - dirY[i] / L * o) / lado + 0.5, (p[1] + dirX[i] / L * o) / lado + 0.5)))) / EX
    })
    const runMax = nivM.map((_, i) => { let m = 0; for (let k = -win; k <= win; k++) m = Math.max(m, nivM[Math.min(nivM.length - 1, Math.max(0, i + k))]); return m })
    const runMaxSm = sm(runMax)
    const hSm = sm(raw.map((p) => this.hAt(p[0] / lado + 0.5, p[1] / lado + 0.5)))
    const samples = raw.map((p, i) => {
      const L = Math.hypot(dirX[i], dirY[i]) || 1
      const dx = dirX[i] / L, dy = dirY[i] / L
      return { d: ds[i], x: p[0] / lado + 0.5, y: p[1] / lado + 0.5, dx, dy, yC: (runMaxSm[i] + Maqueta.LIFT) * EX, yF: (hSm[i] + 4) * EX }
    })
    this.samples = samples
    // mitred lateral offsets, constant width
    for (let i = 0; i < samples.length; i++) {
      const a = samples[Math.max(0, i - 1)], b = samples[Math.min(samples.length - 1, i + 1)]
      const p1 = [-a.dy, a.dx], p2 = [-b.dy, b.dx]
      let mx = p1[0] + p2[0], my = p1[1] + p2[1]
      const ML = Math.hypot(mx, my)
      if (ML < 1e-4) { mx = p1[0]; my = p1[1] } else { mx /= ML; my /= ML }
      const sc = 1 / Math.max(0.4, mx * p1[0] + my * p1[1])
      samples[i].lat = [mx * half * Math.min(sc, 2.6), my * half * Math.min(sc, 2.6)]
    }
    for (let k = 0; k < samples.length - 1; k++) {
      const A = samples[k], B = samples[k + 1]
      const PX = this.wx(A.x), PZ = this.wz(A.y), QX = this.wx(B.x), QZ = this.wz(B.y)
      emit(PX, PZ, A.yC, A.lat, -1, 0, A.yF, A.d, GOR); emit(PX, PZ, A.yC, A.lat, 1, 0, A.yF, A.d, GOR); emit(QX, QZ, B.yC, B.lat, 1, 0, B.yF, B.d, GOR)
      emit(PX, PZ, A.yC, A.lat, -1, 0, A.yF, A.d, GOR); emit(QX, QZ, B.yC, B.lat, 1, 0, B.yF, B.d, GOR); emit(QX, QZ, B.yC, B.lat, -1, 0, B.yF, B.d, GOR)
      emit(PX, PZ, A.yC, A.lat, -1, 1, A.yF, A.d, SIDE); emit(QX, QZ, B.yC, B.lat, -1, 1, B.yF, B.d, SIDE); emit(QX, QZ, B.yC, B.lat, -1, 0, B.yF, B.d, SIDE)
      emit(PX, PZ, A.yC, A.lat, -1, 1, A.yF, A.d, SIDE); emit(QX, QZ, B.yC, B.lat, -1, 0, B.yF, B.d, SIDE); emit(PX, PZ, A.yC, A.lat, -1, 0, A.yF, A.d, SIDE)
      emit(PX, PZ, A.yC, A.lat, 1, 1, A.yF, A.d, SIDE); emit(QX, QZ, B.yC, B.lat, 1, 0, B.yF, B.d, SIDE); emit(QX, QZ, B.yC, B.lat, 1, 1, B.yF, B.d, SIDE)
      emit(PX, PZ, A.yC, A.lat, 1, 1, A.yF, A.d, SIDE); emit(PX, PZ, A.yC, A.lat, 1, 0, A.yF, A.d, SIDE); emit(QX, QZ, B.yC, B.lat, 1, 0, B.yF, B.d, SIDE)
    }
    // signposts
    const POST = [0.44, 0.36, 0.28], PAPER = [0.97, 0.965, 0.93]
    for (const p of DATOS.puntos) {
      let bi = 0
      for (let i = 0; i < samples.length; i++) if (Math.abs(samples[i].d - p.d) < Math.abs(samples[bi].d - p.d)) bi = i
      const A = samples[bi]
      const sideS = (A.dx * (p.y - A.y) - A.dy * (p.x - A.x)) > 0 ? -1 : 1
      const ox = -A.dy * sideS * 18 / lado, oy = A.dx * sideS * 18 / lado
      const sx = A.x + ox, sy = A.y + oy
      const h = this.hAt(sx, sy)
      const gy = (h <= this.cotas[0] ? 0.3 : this.nivel(h)) + 0.4, ga = (h + 2) * EX
      const X0 = this.wx(sx), Z0 = this.wz(sy)
      const c = Math.cos(Math.atan2(-A.dy, A.dx)), sn = Math.sin(Math.atan2(-A.dy, A.dx))
      const R = (lx, lz, y) => [X0 + lx * c - lz * sn, y, Z0 + lx * sn + lz * c]
      const s = p.d + 25
      const h1 = 9, w = 0.3
      const box = (p1, p2, p3, p4, col) => {
        for (const q of [p1, p2, p3, p1, p3, p4]) emit(q[0], q[2], q[1], [0, 0], 0, 0, q[1], s, col)
      }
      const corners = [[-w, -w], [w, -w], [w, w], [-w, w]]
      for (let e2 = 0; e2 < 4; e2++) {
        const cA = corners[e2], cB = corners[(e2 + 1) % 4]
        box(R(cA[0], cA[1], gy), R(cB[0], cB[1], gy), R(cB[0], cB[1], gy + h1), R(cA[0], cA[1], gy + h1), POST)
      }
      const dot = p.tipo === 'auga' ? [0.18, 0.56, 0.77] : [1.0, 0.824, 0.118]
      const pw = 3.4, ph2 = 2.4, cy = gy + h1 + ph2
      for (const sgn of [1, -1]) {
        const Q = (lx, ly) => R(lx, 0.5 * sgn, cy + ly)
        box(Q(-pw, -ph2), Q(pw, -ph2), Q(pw, ph2), Q(-pw, ph2), PAPER)
        const mark = (du, dv, r) => box(Q(du - r, dv - r), Q(du + r, dv - r), Q(du + r, dv + r), Q(du - r, dv + r), dot)
        if (p.tipo === 'auga') mark(0, 0, 0.95)
        else { mark(-1.3, 0, 0.55); mark(0.55, 0.5, 0.55); mark(0.55, -0.6, 0.55) }
      }
    }
    this.ribBuf = this._mkBuf(f)
    this.ribN = f.length / 12
    this.ribFields = [['aC', 3], ['aL', 2], ['aSgn', 1], ['aDrop', 1], ['aY2', 1], ['aS', 1], ['aCol', 3]]
  }

  // ---------- clouds ----------
  _buildClouds() {
    const f = []
    const emit = (p, col, a, idx) => f.push(p[0], p[1], p[2], col[0], col[1], col[2], a, idx)
    const m = this._malla('nube', MODELOS.nube)
    const bases = [[-900, 1420, -1600, 780], [300, 1520, 200, 620], [-300, 1400, 1800, 560], [900, 1560, 2900, 460]]
    bases.forEach((b, idx) => {
      const s = b[3] / Math.max(1, m.maxX - m.minX)
      const a = m.arr
      for (let t = 0; t < a.length; t += 9)
        emit([(a[t] - (m.minX + m.maxX) / 2) * s, (a[t + 1] - m.minY) * s, a[t + 2] * s], [a[t + 6], a[t + 7], a[t + 8]], 1, idx)
      const EDGE = [0.72, 0.79, 0.85], top = (m.maxY - m.minY) * s
      for (const tx of [-b[3] * 0.22, b[3] * 0.26]) {
        for (const horiz of [true, false]) {
          const w2 = 2.6
          const p = (dx, dz, y, al) => emit([tx + dx, y, dz], EDGE, al, idx)
          if (horiz) { p(-w2, 0, top, 0.55); p(w2, 0, top, 0.55); p(w2, 0, top + 1250, 0); p(-w2, 0, top, 0.55); p(w2, 0, top + 1250, 0); p(-w2, 0, top + 1250, 0) }
          else { p(0, -w2, top, 0.55); p(0, w2, top, 0.55); p(0, w2, top + 1250, 0); p(0, -w2, top, 0.55); p(0, w2, top + 1250, 0); p(0, -w2, top + 1250, 0) }
        }
      }
    })
    this.cloudBuf = this._mkBuf(f)
    this.cloudN = f.length / 8
    this.cloudFields = [['aPos', 3], ['aCol', 3], ['aAlpha', 1], ['aIdx', 1]]
    this.cloudBase = [[-900, 1420, -1600, 430], [300, 1520, 200, 360], [-300, 1400, 1800, 300], [900, 1560, 2900, 250]]
  }

  _buildTable() {
    const R = this.lado * 12, y = Maqueta.BASE * this.EX - 0.4
    const f = []
    for (const [x1, z1, x2, z2] of [[-R, -R, 0, 0], [0, -R, R, 0], [-R, 0, 0, R], [0, 0, R, R]]) {
      const ring = [[x1, z1], [x1, z2], [x2, z2], [x2, z1]]
      for (const k of [0, 1, 2, 0, 2, 3]) f.push(ring[k][0], y, ring[k][1], 0, 1, 0)
    }
    this.tableBuf = this._mkBuf(f)
    this.tableN = f.length / 6
  }

  _buildFoto() {
    if (typeof FOTO === 'undefined') return
    const gl = this.gl, EX = this.EX, n2 = 193, lado = this.lado
    const pos = new Float32Array(n2 * n2 * 3), nor = new Float32Array(n2 * n2 * 3), uv = new Float32Array(n2 * n2 * 2), idx = []
    for (let gj = 0; gj < n2; gj++) for (let gi = 0; gi < n2; gi++) {
      const k = gj * n2 + gi, x = gi / (n2 - 1), y = gj / (n2 - 1)
      const h = this.hAt(x, y)
      pos[k * 3] = (x - 0.5) * lado; pos[k * 3 + 1] = (h - 1.1) * EX; pos[k * 3 + 2] = (y - 0.5) * lado
      const e = 2 / (n2 - 1)
      const hx = (this.hAt(x + e, y) - this.hAt(x - e, y)) * EX / (e * lado)
      const hz = (this.hAt(x, y + e) - this.hAt(x, y - e)) * EX / (e * lado)
      const nn = V.norm([-hx, 1, -hz])
      nor[k * 3] = nn[0]; nor[k * 3 + 1] = nn[1]; nor[k * 3 + 2] = nn[2]
      uv[k * 2] = x; uv[k * 2 + 1] = y
    }
    for (let gj = 0; gj < n2 - 1; gj++) for (let gi = 0; gi < n2 - 1; gi++) {
      const a = gj * n2 + gi, b2 = a + 1, c = a + n2, d = c + 1
      idx.push(a, c, b2, b2, c, d)
    }
    this.fotoPos = buffer(gl, pos); this.fotoNor = buffer(gl, nor); this.fotoUv = buffer(gl, uv)
    this.fotoIdx = buffer(gl, new Uint16Array(idx), gl.ELEMENT_ARRAY_BUFFER)
    this.fotoIdxN = idx.length
    this.trisFoto = idx.length / 3
    this.fotoTex = null
    const img = new Image()
    img.onload = () => {
      const t = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
      this.fotoTex = t
      this.needsRender = true
    }
    img.src = FOTO
  }

  _mkBuf(f) { return buffer(this.gl, new Float32Array(f)) }

  // ---------- shaders ----------
  _shaders() {
    const gl = this.gl
    const DERIV = this.deriv ? '#extension GL_OES_standard_derivatives : enable\n' : ''
    const HEAD = DERIV + `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif`
    const FOGPAR = `uniform vec3 uFogCol; uniform vec2 uFogRange; uniform vec3 uEye;
vec3 foggy(vec3 col, vec3 w){ float d = length(w - uEye); return mix(col, uFogCol, smoothstep(uFogRange.x, uFogRange.y, d) * 0.9); }`
    const SWEEP = `uniform float uSweep;
bool swept(vec3 w){ return uSweep > -9000.0 && (w.x + w.z) * 0.7071 < uSweep; }`
    const CLOUDSH = `uniform vec4 uClouds[4];
float cloudShade(vec3 w, vec3 sun){
  float csh = 0.0;
  for (int k = 0; k < 4; k++){
    vec4 c = uClouds[k];
    if (c.w > 0.0){
      float t = max((c.y - w.y) / max(sun.y, 0.25), 0.0);
      vec2 p = w.xz + sun.xz * t;
      csh = max(csh, smoothstep(c.w, c.w * 0.4, length(p - c.xz)));
    }
  }
  return 1.0 - 0.38 * csh;
}`
    const MARCH = `uniform sampler2D uRel; uniform float uMaxH, uEx, uLado, uMarchStep; uniform vec3 uSun;
float terrainShadow(vec3 w, float bias){
  float tanEl = uSun.y / max(length(uSun.xz), 0.001);
  vec2 dir = normalize(uSun.xz);
  float occ = 0.0, wsum = 0.0;
  for (int k = 1; k <= 12; k++){
    float dist = float(k) * uMarchStep;
    float w2 = 1.0 / (1.0 + float(k) * 0.12);
    vec2 suv = (w.xz + dir * dist) / uLado + 0.5;
    float sh = texture2D(uRel, clamp(suv, vec2(0.001), vec2(0.999))).r * uMaxH * uEx;
    float ray = w.y + dist * tanEl + bias;
    occ += w2 * smoothstep(3.0, 12.0, sh - ray);
    wsum += w2;
  }
  return 1.0 - 0.62 * clamp(occ * 3.0 / wsum, 0.0, 1.0);
}`
    const landVS = `attribute vec3 aPos; attribute vec3 aNor; attribute vec3 aCol; attribute vec2 aWall; attribute float aLvl;
uniform mat4 uVP; uniform float uIntro, uLvlK;
varying vec3 vCol, vNor, vWorld; varying vec2 vWall;
void main(){
  vec3 p = aPos;
  float t0 = aLvl / uLvlK * 1.15;
  float e = clamp((uIntro - t0) / 0.45, 0.0, 1.0);
  e = 1.0 - pow(1.0 - e, 3.0);
  p.y += (1.0 - e) * (-80.0 - p.y);
  vCol = aCol; vNor = aNor; vWorld = p; vWall = aWall;
  gl_Position = uVP * vec4(p, 1.0);
}`
    const landFS = `${HEAD}
varying vec3 vCol, vNor, vWorld; varying vec2 vWall;
${FOGPAR}
${SWEEP}
${CLOUDSH}
${MARCH}
uniform vec3 uSunCol, uSkyCol, uInk; uniform float uFoto;
void main(){
  if (swept(vWorld)) discard;
  vec3 n = normalize(vNor);
  float shadow = terrainShadow(vWorld, 5.0);
  float sun = max(dot(n, uSun), 0.0);
  float wallMask = step(0.001, vWall.y);
  float sunW = mix(sun, 0.30 + 0.70 * sun, wallMask);
  vec3 lit = vCol * (uSunCol * sunW * shadow + uSkyCol * mix(0.42 + 0.30 * n.y, 0.72, wallMask));
  float patch = 0.92 + 0.08 * sin(vWorld.x * 0.006 + sin(vWorld.z * 0.005) * 2.0) * sin(vWorld.z * 0.007 + 1.7);
  lit *= mix(1.0, patch, 1.0 - wallMask);
  if (vWall.y > 0.001 && vWall.x > 0.5){
    // ink line only on the wall top edge, constant screen width
    float mw = (1.0 - vWall.x) * vWall.y;
    float aa = 0.25;
    #ifdef GL_OES_standard_derivatives
    aa = fwidth(mw) * 1.1 + 0.12;
    #endif
    float ink = 1.0 - smoothstep(0.55 - aa, 0.55 + aa, mw);
    lit = mix(lit, uInk * (0.75 + 0.25 * shadow), ink * 0.95);
  }
  lit *= cloudShade(vWorld, uSun);
  gl_FragColor = vec4(foggy(lit, vWorld), 1.0);
}`
    const seaVS = `attribute vec3 aPos; attribute vec3 aNor; attribute vec3 aCol; attribute float aFoam;
uniform mat4 uVP; varying vec3 vCol, vWorld; varying float vFoam;
void main(){ vCol = aCol; vWorld = aPos; vFoam = aFoam; gl_Position = uVP * vec4(aPos, 1.0); }`
    const seaFS = `${HEAD}
varying vec3 vCol, vWorld; varying float vFoam;
${FOGPAR}
${CLOUDSH}
uniform float uT; uniform vec3 uSun;
void main(){
  vec3 col = vCol;
  if (vFoam > 0.5){
    float lap = sin(vWorld.x * 0.09 + uT * 0.9 + sin(vWorld.z * 0.11) * 1.7) * sin(vWorld.z * 0.10 - uT * 0.7 + 1.3);
    col = mix(col, vec3(0.98, 0.99, 1.0), smoothstep(0.35, 0.9, lap) * 0.7);
  } else {
    float sp = sin(vWorld.x * 0.031 + uT * 0.35) * sin(vWorld.z * 0.037 - uT * 0.27);
    col += 0.018 * smoothstep(0.65, 1.0, sp);
  }
  col *= cloudShade(vWorld, uSun);
  gl_FragColor = vec4(foggy(col, vWorld), 1.0);
}`
    const tableVS = `attribute vec3 aPos; attribute vec3 aNor;
uniform mat4 uVP; uniform float uLadoT; varying vec3 vWorld; varying vec2 vUv;
void main(){ vWorld = aPos; vUv = aPos.xz / uLadoT + 0.5; gl_Position = uVP * vec4(aPos, 1.0); }`
    const tableFS = `${HEAD}
varying vec3 vWorld; varying vec2 vUv;
${FOGPAR}
${CLOUDSH}
uniform vec3 uSun, uTableCol;
void main(){
  // one soft shadow: distance to the square of the model, displaced away from the sun
  vec2 q = max(abs(vUv - 0.5 + uSun.xz * 0.045) - 0.47, 0.0);
  float sh = 1.0 - smoothstep(0.0, 0.15, length(q));
  vec3 col = uTableCol * (1.0 - 0.30 * sh * sh);
  col *= cloudShade(vWorld, uSun);
  col = mix(col, uFogCol, clamp(smoothstep(6000.0, 15000.0, length(vWorld - uEye)) * 1.25, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}`
    const propVS = `attribute vec3 aPos; attribute vec3 aNor; attribute vec3 aCol; attribute vec3 aBase; attribute float aEx; attribute float aPh; attribute vec2 aLeg;
uniform mat4 uVP, uModel; uniform float uIntro, uPropK, uLift; uniform vec4 uPiv[10];
varying vec3 vCol, vNor, vWorld;
vec3 rotZ(vec3 p, vec4 pv){ float c = cos(pv.w), s = sin(pv.w); vec3 d = p - pv.xyz; return pv.xyz + vec3(d.x * c - d.y * s, d.x * s + d.y * c, d.z); }
vec3 rotZd(vec3 n, float a){ float c = cos(a), s = sin(a); return vec3(n.x * c - n.y * s, n.x * s + n.y * c, n.z); }
void main(){
  float k2 = 1.0 + (aEx - 1.0) * uPropK;
  vec3 p = aBase + (aPos - aBase) * k2;
  p.y += uLift;
  float e = clamp((uIntro - 1.05 - aPh * 0.55) / 0.34, 0.0, 1.0);
  e = 1.0 - pow(1.0 - e, 3.0);
  p.y = aBase.y + uLift + (p.y - aBase.y - uLift) * e;
  vec3 nn = aNor;
  if (aLeg.x > -0.5){
    for (int k = 0; k < 10; k++) if (float(k) == aLeg.x){ p = rotZ(p, uPiv[k]); nn = rotZd(nn, uPiv[k].w); }
  }
  if (aLeg.y > -0.5){
    for (int k = 0; k < 10; k++) if (float(k) == aLeg.y){ p = rotZ(p, uPiv[k]); nn = rotZd(nn, uPiv[k].w); }
  }
  vec4 wp = uModel * vec4(p, 1.0);
  vWorld = wp.xyz;
  vNor = mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * nn;
  vCol = aCol;
  gl_Position = uVP * wp;
}`
    const propFS = `${HEAD}
varying vec3 vCol, vNor, vWorld;
${FOGPAR}
${SWEEP}
${CLOUDSH}
${MARCH}
uniform vec3 uSunCol, uSkyCol;
void main(){
  if (swept(vWorld)) discard;
  vec3 n = normalize(vNor);
  float shadow = mix(1.0, terrainShadow(vWorld, 30.0), 0.6);
  float sun = max(dot(n, uSun), 0.0);
  vec3 lit = vCol * (uSunCol * sun * shadow + uSkyCol * (0.92 + 0.26 * n.y));
  lit *= cloudShade(vWorld, uSun);
  gl_FragColor = vec4(foggy(lit, vWorld), 1.0);
}`
    const ribVS = `attribute vec3 aC; attribute vec2 aL; attribute float aSgn; attribute float aDrop; attribute float aY2; attribute float aS; attribute vec3 aCol;
uniform mat4 uVP; uniform float uFoto, uRibW, uRibDrop;
varying vec3 vCol, vNor, vWorld; varying float vS;
void main(){
  vec2 lat = aL * aSgn * uRibW;
  float yT = mix(aC.y, aY2 + 6.0, uFoto) - aDrop * uRibDrop * (1.0 - uFoto);
  vec3 p = vec3(aC.x + lat.x, yT, aC.z + lat.y);
  vec3 n = aDrop > 0.5 ? normalize(vec3(aL.x, 0.0, aL.y)) * aSgn : vec3(0.0, 1.0, 0.0);
  vCol = aCol; vNor = n; vWorld = p; vS = aS;
  gl_Position = uVP * vec4(p, 1.0);
}`
    const ribFS = `${HEAD}
varying vec3 vCol, vNor, vWorld; varying float vS;
${FOGPAR}
${CLOUDSH}
uniform float uDraw, uDone; uniform highp float uFoto; uniform vec3 uSun, uGorse;
void main(){
  if (vS > uDraw) discard;
  float signFlag = step(0.25, vCol.b);
  if (uFoto > 0.5 && signFlag < 0.5 && vCol.r < 0.9) discard;
  vec3 gorse = mix(mix(uGorse, vec3(0.93, 0.95, 0.96), 0.62), uGorse, step(vS, uDone));
  float side = 1.0 - step(0.9, vCol.r);
  vec3 ribCol = mix(gorse, gorse * 0.55, side);
  vec3 col3 = mix(ribCol, vCol, signFlag);
  float sun = max(dot(normalize(vNor + vec3(0.0, 0.35, 0.0)), uSun), 0.0);
  col3 *= (0.80 + 0.32 * sun);
  col3 *= cloudShade(vWorld, uSun);
  gl_FragColor = vec4(foggy(col3, vWorld), 1.0);
}`
    const cloudVS = `attribute vec3 aPos; attribute vec3 aCol; attribute float aAlpha; attribute float aIdx;
uniform mat4 uVP; uniform vec4 uClouds[4];
varying vec3 vCol; varying float vAlpha; varying vec3 vWorld;
void main(){
  int idx = int(aIdx + 0.5);
  vec3 off = vec3(0.0);
  for (int k = 0; k < 4; k++) if (k == idx) off = uClouds[k].xyz;
  vec3 p = aPos + off;
  vCol = aCol; vAlpha = aAlpha; vWorld = p;
  gl_Position = uVP * vec4(p, 1.0);
}`
    const cloudFS = `${HEAD}
varying vec3 vCol; varying float vAlpha; varying vec3 vWorld;
${FOGPAR}
${SWEEP}
uniform float uFoto;
void main(){
  if (vAlpha < 0.02) discard;
  if (swept(vWorld)) discard;
  vec3 col = foggy(vCol, vWorld);
  gl_FragColor = vec4(col, vAlpha * (1.0 - uFoto));
}`
    const fotoVS = `attribute vec3 aPos; attribute vec3 aNor; attribute vec2 aUv;
uniform mat4 uVP; varying vec2 vUv; varying vec3 vWorld, vNor;
void main(){ vUv = aUv; vWorld = aPos; vNor = aNor; gl_Position = uVP * vec4(aPos, 1.0); }`
    const fotoFS = `${HEAD}
varying vec2 vUv; varying vec3 vWorld, vNor;
${FOGPAR}
${CLOUDSH}
uniform sampler2D uFotoTex; uniform float uSweepOn, uSweepVal; uniform vec3 uSun, uSeaCol;
void main(){
  if (uSweepOn > 0.5 && (vWorld.x + vWorld.z) * 0.7071 >= uSweepVal) discard;
  vec3 f = texture2D(uFotoTex, vUv).rgb;
  float u = vUv.x, v = vUv.y;
  float corner = smoothstep(0.34, 0.05, u + 0.55 * min(v, 1.0 - v));
  f = mix(f, uSeaCol, corner);
  f *= 0.86 + 0.22 * max(dot(normalize(vNor), uSun), 0.0);
  f *= cloudShade(vWorld, uSun);
  float d = length(vWorld - uEye);
  f = mix(f, uFogCol, smoothstep(12000.0, 26000.0, d) * 0.85);
  gl_FragColor = vec4(f, 1.0);
}`
    this.prog = {
      land: programa(gl, landVS, landFS),
      sea: programa(gl, seaVS, seaFS),
      table: programa(gl, tableVS, tableFS),
      prop: programa(gl, propVS, propFS),
      rib: programa(gl, ribVS, ribFS),
      cloud: programa(gl, cloudVS, cloudFS),
      foto: programa(gl, fotoVS, fotoFS),
    }
  }

  // ---------- camera ----------
  setFoto(t) { this.fotoT = Math.min(Math.max(t, 0), 1) }
  setChase(eye, target) { this.chase = { eye, target } }
  clearChase() { this.chase = null }
  updateCamera(fov = 0.85) {
    const aspect = this.css[0] / Math.max(1, this.css[1])
    if (this.chase) {
      const eye = this.chase.eye, t = this.chase.target
      const ux = eye[0] / this.lado + 0.5, uz = eye[2] / this.lado + 0.5
      const minY = Math.max(this.hAt(ux, uz) * this.EX + 22, 6)
      if (eye[1] < minY) eye[1] = minY
      this.eye = eye
      this.view = M.mirar(eye, t)
      this.vp = this._lente(M.mul(M.perspectiva(fov, aspect, 6, 60000), this.view))
      return
    }
    const c = this.cam
    c.pitch = Math.min(Math.max(c.pitch, 0.06), 1.45)
    c.dist = Math.min(Math.max(c.dist, 350), 30000)
    const cp = Math.cos(c.pitch)
    this.eye = [c.tx + c.dist * cp * Math.sin(c.yaw), c.ty + c.dist * Math.sin(c.pitch), c.tz + c.dist * cp * Math.cos(c.yaw)]
    const ux = this.eye[0] / this.lado + 0.5, uz = this.eye[2] / this.lado + 0.5
    const minY = Math.max(this.hAt(ux, uz) * this.EX + 26, 8)
    if (this.eye[1] < minY) this.eye[1] = minY
    this.view = M.mirar(this.eye, [c.tx, c.ty, c.tz])
    this.vp = this._lente(M.mul(M.perspectiva(fov, aspect, 6, 60000), this.view))
  }
  /** Lens shift in clip units: moves the picture to the free part of the screen without turning the camera. */
  _lente(m) {
    const [x, y] = this.lente ?? [0, 0]
    for (let c = 0; c < 4; c++) { m[c * 4] += x * m[c * 4 + 3]; m[c * 4 + 1] += y * m[c * 4 + 3] }
    return m
  }
  screen(p) { return M.proxectar(this.vp, p, this.css[0], this.css[1]) }
  /** Point on the ribbon curve at distance d (the ghamusino walks this same curve). */
  routePoint(d) {
    d = Math.min(Math.max(d, 0), this.FIN)
    const S = this.samples
    let lo = 0, hi = S.length - 1
    while (lo + 1 < hi) { const m = (lo + hi) >> 1; if (S[m].d < d) lo = m; else hi = m }
    const A = S[lo], B = S[hi], t = B.d > A.d ? (d - A.d) / (B.d - A.d) : 0
    const x = A.x + (B.x - A.x) * t, y = A.y + (B.y - A.y) * t
    const yC = A.yC + (B.yC - A.yC) * t, yF = A.yF + (B.yF - A.yF) * t
    const dx = A.dx + (B.dx - A.dx) * t, dy = A.dy + (B.dy - A.dy) * t
    const kf = this.fotoT || 0
    const yw = yC + (yF + 6 - yC) * kf
    return { x: this.wx(x), y: yw, z: this.wz(y), rumbo: Math.atan2(-dy, dx) }
  }

  // ---------- render ----------
  resize(tope) { this.css = axustar(this.canvas, tope ?? (innerWidth < 700 ? 1.5 : 2)) }
  render(st) {
    const gl = this.gl
    if (!gl) return
    if (!this.prog) this._shaders()
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    const SUN = V.norm([-0.55, 0.62, -0.55])
    const SUNC = [1.24, 1.10, 0.86], SKYC = [0.40, 0.50, 0.62], INK = [0.07, 0.19, 0.23]
    const FOG = [0.894, 0.929, 0.949], TABLE = [0.872, 0.906, 0.930]
    const foto = this.fotoT || 0
    const sweepOn = foto > 0.002 && foto < 0.998
    const sweepLine = -12000 + 24000 * foto
    const cp = this._cloudPos
    for (let k = 0; k < 4; k++) {
      const b = this.cloudBase[k]
      cp[k * 4] = b[0] + (st.clouds ? Math.sin(st.t * 0.021 + k * 2.4) * 320 + Math.sin(st.t * 0.007 + k) * 180 : 0)
      cp[k * 4 + 1] = b[1]
      cp[k * 4 + 2] = b[2] + (st.clouds ? Math.cos(st.t * 0.013 + k * 1.7) * 140 : 0)
      cp[k * 4 + 3] = b[3]
    }
    const common = (p) => {
      gl.uniformMatrix4fv(p.u.uVP, false, this.vp)
      if (p.u.uEye) gl.uniform3fv(p.u.uEye, this.eye)
      if (p.u.uFogCol) gl.uniform3fv(p.u.uFogCol, FOG)
      if (p.u.uFogRange) gl.uniform2fv(p.u.uFogRange, [9000, 26000])
      if (p.u.uClouds) gl.uniform4fv(p.u.uClouds, cp)
      if (p.u.uSun) gl.uniform3fv(p.u.uSun, SUN)
      if (p.u.uSunCol) gl.uniform3fv(p.u.uSunCol, SUNC)
      if (p.u.uSkyCol) gl.uniform3fv(p.u.uSkyCol, SKYC)
      if (p.u.uSweep) gl.uniform1f(p.u.uSweep, sweepOn ? sweepLine : -99999)
      if (p.u.uRel) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.relTex); gl.uniform1i(p.u.uRel, 0) }
      if (p.u.uMaxH) { gl.uniform1f(p.u.uMaxH, this.maxH); gl.uniform1f(p.u.uEx, this.EX); gl.uniform1f(p.u.uLado, this.lado) }
    }
    { // table
      const p = this.prog.table
      gl.useProgram(p.p); common(p)
      gl.uniform3fv(p.u.uTableCol, TABLE)
      gl.uniform1f(p.u.uLadoT, this.lado)
      atributos(gl, p, this.tableBuf, [['aPos', 3], ['aNor', 3]])
      gl.drawArrays(gl.TRIANGLES, 0, this.tableN)
    }
    { // sea + rings
      const p = this.prog.sea
      gl.useProgram(p.p); common(p)
      gl.uniform1f(p.u.uT, st.t)
      atributos(gl, p, this.seaBuf, this.seaFields)
      gl.drawArrays(gl.TRIANGLES, 0, this.seaPlaneN)
      if (foto < 0.5) gl.drawArrays(gl.TRIANGLES, this.seaPlaneN, this.seaN - this.seaPlaneN)
    }
    if (foto > 0.002 && this.fotoTex) { // photo relief, opaque, sweep-revealed
      const p = this.prog.foto
      gl.useProgram(p.p); common(p)
      gl.uniform1f(p.u.uSweepOn, sweepOn ? 1 : 0)
      gl.uniform1f(p.u.uSweepVal, sweepLine)
      gl.uniform3fv(p.u.uSeaCol, [0.10, 0.42, 0.64])
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.fotoTex); gl.uniform1i(p.u.uFotoTex, 1)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.fotoPos); gl.enableVertexAttribArray(p.a.aPos); gl.vertexAttribPointer(p.a.aPos, 3, gl.FLOAT, false, 0, 0)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.fotoNor); gl.enableVertexAttribArray(p.a.aNor); gl.vertexAttribPointer(p.a.aNor, 3, gl.FLOAT, false, 0, 0)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.fotoUv); gl.enableVertexAttribArray(p.a.aUv); gl.vertexAttribPointer(p.a.aUv, 2, gl.FLOAT, false, 0, 0)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.fotoIdx)
      gl.drawElements(gl.TRIANGLES, this.fotoIdxN, gl.UNSIGNED_SHORT, 0)
    }
    if (foto < 0.995) { // terraces
      const p = this.prog.land
      gl.useProgram(p.p); common(p)
      gl.uniform1f(p.u.uMarchStep, 40); gl.uniform1f(p.u.uIntro, st.intro); gl.uniform1f(p.u.uLvlK, this.K + 1)
      gl.uniform3fv(p.u.uInk, INK)
      atributos(gl, p, this.landBuf, this.landFields)
      gl.drawArrays(gl.TRIANGLES, 0, this.landN)
    }
    { // ribbon + signposts: AR overlay over the photo
      const p = this.prog.rib
      gl.useProgram(p.p); common(p)
      gl.uniform1f(p.u.uDraw, st.draw ?? this.FIN)
      gl.uniform1f(p.u.uDone, st.done ?? 0)
      gl.uniform1f(p.u.uRibW, this.ribW)
      gl.uniform1f(p.u.uRibDrop, this.ribDrop)
      gl.uniform3fv(p.u.uGorse, [1.0, 0.824, 0.118])
      // over the photo the ribbon lies on the smooth ground: the offset keeps its edges above it, hills still hide it
      gl.uniform1f(p.u.uFoto, foto)
      if (foto > 0) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-6, -600) }
      atributos(gl, p, this.ribBuf, this.ribFields)
      gl.drawArrays(gl.TRIANGLES, 0, this.ribN)
      gl.disable(gl.POLYGON_OFFSET_FILL)
    }
    { // props + landmarks + ghamusino
      const p = this.prog.prop
      gl.useProgram(p.p); common(p)
      gl.uniform1f(p.u.uMarchStep, 52)
      gl.uniform1f(p.u.uIntro, st.intro)
      gl.uniform1f(p.u.uPropK, this.propK)
      gl.uniform4fv(p.u.uPiv, this.ghaPiv)
      const ID = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
      gl.enable(gl.CULL_FACE)
      gl.uniformMatrix4fv(p.u.uModel, false, ID)
      gl.uniform1f(p.u.uLift, 0)
      if (foto < 0.998) {
        atributos(gl, p, this.propBuf, this.propFields)
        gl.drawArrays(gl.TRIANGLES, 0, this.propN)
      }
      gl.uniform1f(p.u.uSweep, -99999)
      gl.uniform1f(p.u.uLift, foto * this.S * 0.5 * this.EX)
      atributos(gl, p, this.lmBuf, this.propFields)
      gl.drawArrays(gl.TRIANGLES, 0, this.lmN)
      const g = this.gha
      if (g && g.visible && (st.draw ?? this.FIN) > 40) {
        const rp = this.routePoint(g.d)
        const s = g.scale
        const bob = (0.030 + 0.026 * Math.abs(Math.sin(g.ph))) * s * (st.walkOn === false ? 0 : 1)
        const lean = Math.min(Math.max((g.slope || 0) / 100, -0.45), 0.45) * 0.5
        const cl = Math.cos(lean), sl = Math.sin(lean)
        const rz = new Float32Array([cl, sl, 0, 0, -sl, cl, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
        const cy = Math.cos(rp.rumbo), sy = Math.sin(rp.rumbo)
        const ry = new Float32Array([cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, 0, 0, 0, 1])
        const sc = new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1])
        const tr = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, rp.x, rp.y + bob, rp.z, 1])
        gl.uniform1f(p.u.uLift, 0)
        gl.uniformMatrix4fv(p.u.uModel, false, M.mul(tr, M.mul(ry, M.mul(rz, sc))))
        atributos(gl, p, this.ghaBuf, this.ghaFields)
        gl.drawArrays(gl.TRIANGLES, 0, this.ghaN)
      }
      gl.disable(gl.CULL_FACE)
    }
    if (st.clouds !== false && foto < 0.995) { // clouds
      const p = this.prog.cloud
      gl.useProgram(p.p); common(p)
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
      atributos(gl, p, this.cloudBuf, this.cloudFields)
      gl.drawArrays(gl.TRIANGLES, 0, this.cloudN)
      gl.disable(gl.BLEND)
    }
  }
}
