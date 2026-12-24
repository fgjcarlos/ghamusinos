// Realistic 3D map: open elevation, photo, buildings and trees baked by real/preparar.mjs.
// ES module, loaded over http together with the `mapa/` folder. Metres; x east, y up, z south.
import * as THREE from './three.module.js'

const CEO = /* glsl */ `
uniform vec3 uSol; uniform vec3 uCorSol; uniform vec3 uCenit; uniform vec3 uHorizonte; uniform float uBruma; uniform float uHora;
vec3 ceo(vec3 d){
  float h = max(d.y, 0.0), s = max(dot(d, uSol), 0.0);
  vec3 c = mix(uHorizonte, uCenit, pow(smoothstep(0.0, 0.75, h), 0.55));
  c += uCorSol * (0.16 * pow(s, 6.0) + 0.3 * pow(s, 60.0)) * (1.0 - 0.4 * h);
  return c;
}
vec3 aire(vec3 c, vec3 w, vec3 cam){
  vec3 v = w - cam; float l = length(v); v /= l;
  // Haze thins out with height, so valleys and the coast sit in more air than the summits.
  float hm = max((w.y + cam.y) * 0.5, 0.0);
  float a = 1.0 - exp(-l * uBruma * exp(-hm / 900.0));
  a = max(a, smoothstep(16000.0, 64000.0, l)); // the last tile of sea ends inside the haze, never as an edge
  return mix(c, ceo(normalize(vec3(v.x, max(v.y, 0.0) + 0.015, v.z))) * 0.96, a);
}
float hs(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float rn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); }
`
// Every built-in material gets the same air instead of the plain fog.
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vMundo;\n#endif'
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vMundo = (inverse(viewMatrix) * mvPosition).xyz;\n#endif'
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\n varying vec3 vMundo;\n${CEO}\n#endif`
// three adds its fog after tone mapping; air is light, so it goes before, with the rest of the light.
THREE.ShaderChunk.fog_fragment = ''
THREE.ShaderChunk.opaque_fragment += '\n#ifdef USE_FOG\n gl_FragColor.rgb = aire(gl_FragColor.rgb, vMundo, cameraPosition);\n#endif\n'

const suave = (a, b, x) => { x = Math.min(Math.max((x - a) / (b - a), 0), 1); return x * x * (3 - 2 * x) }

async function abrir(url, Tipo) {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`${url}: ${r.status}`)
  return new Tipo(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
}
const alturas = (q, w) => {
  const S = new Float32Array(q.length)
  for (let i = 0, v = 0; i < q.length; i++) { v = i % w ? v + q[i] : q[i]; S[i] = v / 20 }
  return S
}

export class Real {
  constructor(canvas, { base = new URL('./', import.meta.url).href, movil = false, conservar = false, simple = false } = {}) {
    this.canvas = canvas; this.base = base; this.movil = movil; this.simple = simple // simple: relief and photo only, no buildings or trees
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: conservar, powerPreference: 'high-performance' })
    const R = this.renderer
    R.toneMapping = THREE.ACESFilmicToneMapping
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false
    this.maxAniso = Math.min(8, R.capabilities.getMaxAnisotropy())
    this.escena = new THREE.Scene()
    this.escena.fog = new THREE.Fog(0xffffff, 1, 2) // switches the chunks above on
    this.camara = new THREE.PerspectiveCamera(46, 1, 3, 70000)
    this.sol = new THREE.DirectionalLight(0xffffff, 3)
    this.sol.castShadow = true
    this.sol.shadow.mapSize.setScalar(movil ? 1024 : 2048)
    this.sol.shadow.bias = -0.0012; this.sol.shadow.normalBias = 2.2
    this.ambiente = new THREE.HemisphereLight(0xffffff, 0x556644, 1)
    this.escena.add(this.sol, this.sol.target, this.ambiente)
    const c = () => ({ value: new THREE.Color() })
    this.u = { uSol: { value: new THREE.Vector3(0, 1, 0) }, uCorSol: c(), uCenit: c(), uHorizonte: c(), uBruma: { value: 0.000045 }, uHora: { value: 0 }, uFeito: { value: 0 }, uFoco: { value: new THREE.Vector3() }, uCopas: { value: movil ? 650 : 1100 } }
    this.anacos = []; this.listo = false
    this.hora(12)
    this.tamano()
  }

  async cargar(avance = () => {}) {
    const b = this.base, m = (this.m = await (await fetch(b + 'mapa.json')).json())
    let n = 0
    const paso = (p) => p.then((v) => (avance(++n / (this.simple ? 7 : 9)), v))
    const tex = (f) => new THREE.TextureLoader().loadAsync(b + f).then((t) => this._tex(t))
    const [q, ql, mar, marL, casas, arb, foto, plano] = await Promise.all([
      paso(abrir(b + 'relevo.bin.gz', Int16Array)), paso(abrir(b + 'relevo-lonxe.bin.gz', Int16Array)),
      paso(abrir(b + 'mar.bin.gz', Uint8Array)), paso(abrir(b + 'mar-lonxe.bin.gz', Uint8Array)),
      this.simple ? null : paso(abrir(b + 'casas.bin.gz', Int16Array)), this.simple ? null : paso(abrir(b + 'arbores.bin.gz', Uint16Array)), paso(tex('foto-lonxe.webp')), paso(tex('plano.webp')),
    ])
    this.w = m.NX * m.N + 1; this.h = m.NY * m.N + 1; this.cela = m.T / m.N
    this.H = alturas(q, this.w); this.mar = mar
    this.wl = m.NL * m.NF + 1; this.HL = alturas(ql, this.wl); this.marL = marL
    this._ceo(); this._lonxe(foto); this._preto(plano); this.bosque = []; if (casas) this._casas(casas); if (arb) this._arbores(arb); this._ruta()
    this.listo = true
    avance(1)
    return this
  }

  _tex(t) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = this.maxAniso; t.flipY = true; return t }

  /** Ground height at a local point. */
  chan(x, z) {
    const m = this.m, u = (x + m.ox) / this.cela, v = (z + m.oz) / this.cela
    if (u >= 0 && v >= 0 && u < this.w - 1 && v < this.h - 1) return bilinear(this.H, this.w, u, v)
    const c = m.TL / m.NF, a = (x - m.lonxe[0]) / c, b = (z - m.lonxe[1]) / c
    return a >= 0 && b >= 0 && a < this.wl - 1 && b < this.wl - 1 ? bilinear(this.HL, this.wl, a, b) : 0
  }
  /** Board units (0..1 over the square of kit/datos.js) to local x, z. */
  local(x, y) { const k = this.m.xy; return [k[0] + x * k[1], k[2] + y * k[3]] }

  /** Stands a kit model (`malla()` triangles) on the ground, `alto` metres tall, facing `rumbo` radians from east. */
  peza(tri, x, z, alto, rumbo = 0) {
    const P = [], N = [], C = [], c = new THREE.Color()
    let max = 0
    for (let i = 0; i < tri.length; i += 9) max = Math.max(max, tri[i + 1])
    for (let i = 0; i < tri.length; i += 9) { P.push(tri[i], tri[i + 1], tri[i + 2]); N.push(tri[i + 3], tri[i + 4], tri[i + 5]); c.setRGB(tri[i + 6], tri[i + 7], tri[i + 8], THREE.SRGBColorSpace); C.push(c.r, c.g, c.b) }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3))
    const o = new THREE.Mesh(g, this._aire(new THREE.MeshLambertMaterial({ vertexColors: true })))
    o.scale.setScalar(alto / max); o.rotation.y = -rumbo; o.position.set(x, this.chan(x, z), z); o.castShadow = o.receiveShadow = true
    this.escena.add(o)
    return o
  }

  _aire(mat, extra, chave = '') {
    // three keys programs by the source of this callback, which is the same for all of them.
    mat.customProgramCacheKey = () => (extra ? extra.toString().length : 0) + chave
    mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.u); extra?.(s) }
    return mat
  }

  _terreo(map, lonxe) {
    const mat = new THREE.MeshLambertMaterial({ map })
    const m = this.m
    return this._aire(mat, (s) => {
      s.uniforms.uCaixa = { value: new THREE.Vector4(-m.ox, -m.oz, m.ox, m.oz) }
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aMar; varying float vMar; varying float vChan;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMar = aMar; vChan = normal.y;')
      s.fragmentShader = s.fragmentShader
        .replace('void main() {', `varying float vMar; varying float vChan; uniform vec4 uCaixa;
vec3 auga(vec3 foto, float d, vec3 w, vec3 cam){
  vec3 v = normalize(cam - w); float l = distance(cam, w), t = uHora;
  float f1 = 1.0 / (1.0 + l * 0.004), f2 = 1.0 / (1.0 + l * 0.0006);
  vec2 g = vec2(0.0);
  vec2 p = w.xz * 0.012 + vec2(t * 0.05, -t * 0.035);
  g += (vec2(rn(p + vec2(0.4, 0)) - rn(p - vec2(0.4, 0)), rn(p + vec2(0, 0.4)) - rn(p - vec2(0, 0.4)))) * 0.10 * f2;
  p = w.xz * 0.07 + vec2(-t * 0.16, t * 0.12);
  g += (vec2(rn(p + vec2(0.4, 0)) - rn(p - vec2(0.4, 0)), rn(p + vec2(0, 0.4)) - rn(p - vec2(0, 0.4)))) * 0.13 * f2;
  p = w.xz * 0.35 + vec2(t * 0.5, t * 0.42);
  g += (vec2(rn(p + vec2(0.4, 0)) - rn(p - vec2(0.4, 0)), rn(p + vec2(0, 0.4)) - rn(p - vec2(0, 0.4)))) * 0.11 * f1;
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  float lonxano = smoothstep(120.0, 420.0, d);
  vec3 fondo = mix(foto * 0.95, vec3(0.010, 0.052, 0.082) * (0.35 + dot(uCorSol, vec3(0.25))), lonxano);
  float fr = 0.02 + 0.98 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  vec3 r = reflect(-v, n); r.y = abs(r.y);
  vec3 c = mix(fondo, ceo(r), min(fr, 0.75) * smoothstep(0.0, 40.0, d));
  float br = pow(max(dot(r, uSol), 0.0), mix(420.0, 90.0, smoothstep(300.0, 6000.0, l)));
  return c + uCorSol * br * 0.9 * smoothstep(10.0, 60.0, d);
}
void main() {${lonxe ? '\n if (vMundo.x > uCaixa.x + 2.0 && vMundo.z > uCaixa.y + 2.0 && vMundo.x < uCaixa.z - 2.0 && vMundo.z < uCaixa.w - 2.0) discard;' : ''}`)
        .replace('#include <map_fragment>', `#include <map_fragment>
 if (vMar < 0.5) { float az = max(0.0, diffuseColor.b - max(diffuseColor.r, diffuseColor.g) * 0.92); diffuseColor.rgb += vec3(0.18, 0.12, -0.85) * az;
   float es = 1.0 - smoothstep(0.0, 0.11, dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.2 + vec3(0.020, 0.026, 0.012), es);
   diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.115, 0.108, 0.072) * (0.6 + 0.8 * rn(vMundo.xz * 0.35 + vMundo.y * 0.3)), es * smoothstep(0.92, 0.72, vChan) * 0.85); } // open the darkest shade
 { float l = distance(cameraPosition, vMundo);
   float g = rn(vMundo.xz * 1.7) * 0.6 + rn(vMundo.xz * 5.3) * 0.4; // fine grain where the photo runs out of detail
   diffuseColor.rgb *= 1.0 + (g - 0.5) * 0.5 * (1.0 - smoothstep(40.0, 420.0, l)); }`)
        .replace('#include <opaque_fragment>', 'if (vMar > 0.5) outgoingLight = mix(outgoingLight, auga(outgoingLight, vMar * 2.0, vMundo, cameraPosition), smoothstep(0.5, 6.0, vMar));\n#include <opaque_fragment>')
    }, lonxe ? 'l' : 'p')
  }

  /** Regular grid cut from a height field, with skirts that hide the cracks between levels. */
  _malla(S, M, w, h, i0, j0, n, s, cela, x0, z0) {
    const c = n / s + 1, t = c * c, total = t + 4 * c
    const pos = new Float32Array(total * 3), nor = new Int8Array(total * 3), uv = new Float32Array(total * 2), mar = new Uint8Array(total), idx = []
    const at = (i, j) => S[Math.min(Math.max(j, 0), h - 1) * w + Math.min(Math.max(i, 0), w - 1)]
    const v = new THREE.Vector3()
    const pon = (k, a, b, baixa) => {
      const i = i0 + a * s, j = j0 + b * s
      pos.set([x0 + i * cela, at(i, j) - baixa, z0 + j * cela], k * 3)
      v.set(at(i - s, j) - at(i + s, j), 2 * s * cela, at(i, j - s) - at(i, j + s)).normalize().multiplyScalar(127)
      nor.set([v.x, v.y, v.z], k * 3); uv.set([a / (c - 1), 1 - b / (c - 1)], k * 2)
      mar[k] = M[Math.min(j, h - 1) * w + Math.min(i, w - 1)]
    }
    for (let b = 0; b < c; b++) for (let a = 0; a < c; a++) pon(b * c + a, a, b, 0)
    for (let b = 0; b < c - 1; b++) for (let a = 0; a < c - 1; a++) { const k = b * c + a; idx.push(k, k + c, k + 1, k + 1, k + c, k + c + 1) }
    const beira = [(e) => [e, 0], (e) => [e, c - 1], (e) => [0, e], (e) => [c - 1, e]]
    beira.forEach((f, l) => {
      for (let e = 0; e < c; e++) {
        const [a, b] = f(e), k = t + l * c + e
        pon(k, a, b, s * cela * 0.8)
        if (e < c - 1) { const [a2, b2] = f(e + 1), p = b * c + a, q = b2 * c + a2; l === 0 || l === 3 ? idx.push(p, q, k, q, k + 1, k) : idx.push(p, k, q, q, k, k + 1) }
      }
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true))
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aMar', new THREE.BufferAttribute(mar, 1))
    g.setIndex(idx); g.computeBoundingSphere()
    return g
  }

  _lonxe(foto) {
    const m = this.m, c = m.TL / m.NF
    const g = this._malla(this.HL, this.marL, this.wl, this.wl, 0, 0, m.NL * m.NF, this.movil ? 2 : 1, c, ...m.lonxe)
    this.escena.add(new THREE.Mesh(g, this._terreo(foto, true)))
    // Open sea out to the horizon.
    const p = new THREE.CircleGeometry(68000, 96).rotateX(-Math.PI / 2)
    p.setAttribute('aMar', new THREE.BufferAttribute(new Uint8Array(p.attributes.position.count).fill(255), 1))
    this.mar0 = new THREE.Mesh(p, this._terreo(foto, true)); this.mar0.position.y = -14; this.mar0.frustumCulled = false
    this.escena.add(this.mar0)
  }

  _preto(plano) {
    const m = this.m
    for (let j = 0; j < m.NY; j++) for (let i = 0; i < m.NX; i++) {
      const a = { i, j, n: j * m.NX + i, cx: (i + 0.5) * m.T - m.ox, cz: (j + 0.5) * m.T - m.oz, px: 0, xeo: {} }
      const t = plano.clone() // a coarse photo of the whole area until each tile gets its own
      t.repeat.set(1 / m.NX, 1 / m.NY); t.offset.set(i / m.NX, 1 - (j + 1) / m.NY)
      a.mesh = new THREE.Mesh(this._xeo(a, 4), this._terreo(t))
      a.mesh.receiveShadow = true; a.mesh.castShadow = true; a.paso = 4
      this.escena.add(a.mesh); this.anacos.push(a)
    }
  }
  _xeo(a, s) {
    const m = this.m
    return (a.xeo[s] ??= this._malla(this.H, this.mar, this.w, this.h, a.i * m.N, a.j * m.N, m.N, s, this.cela, -m.ox, -m.oz))
  }

  _ceo() {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: this.u,
      vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); }',
      fragmentShader: `varying vec3 v; ${CEO}
float fb(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * rn(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
void main(){ vec3 d = normalize(v); vec3 c = ceo(d);
  if (d.y > 0.01) { vec2 p = d.xz / (d.y + 0.12) * 1.5 + uHora * 0.004;
    float n = fb(p) * 0.7 + fb(p * vec2(0.5, 1.6) + 4.0) * 0.3, a = smoothstep(0.52, 0.78, n) * smoothstep(0.02, 0.2, d.y);
    float l = 0.75 + 0.35 * smoothstep(0.0, 0.18, n - fb(p + uSol.xz * 0.12) * 0.7 - 0.12);
    c = mix(c, mix(uHorizonte, vec3(1.0), 0.45) * l + uCorSol * 0.10, a * 0.75); }
  float s = dot(d, uSol); c += uCorSol * smoothstep(0.99985, 0.99995, s) * 14.0;
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    })
    const c = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 20), m); c.frustumCulled = false; c.renderOrder = -1
    this.escena.add(c)
  }

  _casas(q) {
    const m = this.m, mat = this._aire(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aMuro; varying vec3 vMuro;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMuro = aMuro;')
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vMuro;\nvoid main() {').replace('#include <color_fragment>', `#include <color_fragment>
 if (vMuro.z > 0.5) { // windows: along the wall, height, wall length
   float n = max(1.0, floor(vMuro.z / 3.4)), a = vMuro.x / vMuro.z * n, b = vMuro.y / 3.0;
   vec2 f = vec2(fract(a), fract(b)); float w = fwidth(a) + fwidth(b);
   float o = step(0.0, vMuro.y) * smoothstep(0.32 - w, 0.32 + w, f.x) * smoothstep(0.68 + w, 0.68 - w, f.x) * smoothstep(0.30 - w, 0.30 + w, f.y) * smoothstep(0.80 + w, 0.80 - w, f.y);
   float on = step(0.25, hs(floor(vec2(a, b)) + floor(vMuro.z * 2.0 + 0.25))) * step(2.6, vMuro.z);
   diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.07, 0.085), o * on * 0.8 * (1.0 - smoothstep(0.2, 0.7, w)));
   diffuseColor.rgb *= 0.82 + 0.18 * smoothstep(-1.0, 2.5, vMuro.y); }`)
    })
    const cal = [[0.86, 0.83, 0.76], [0.80, 0.77, 0.70], [0.88, 0.87, 0.84], [0.62, 0.59, 0.54], [0.82, 0.72, 0.56], [0.55, 0.53, 0.50], [0.90, 0.88, 0.82], [0.74, 0.60, 0.50]].map((c) => c.map((v) => v ** 2.2))
    let k = 0
    for (const a of this.anacos) {
      const P = [], M = [], CO = [], UV = [], T = [], TU = []
      const n = q[k++], tx = a.i * m.T - m.ox, tz = a.j * m.T - m.oz
      for (let e = 0; e < n; e++) {
        const l = q[k++], base = q[k++] / 20 - 0.6, alto = q[k++] / 20, p = []
        for (let i = 0; i < l; i++) p.push(new THREE.Vector2(tx + q[k++] / 20, tz + q[k++] / 20))
        const c = cal[(e * 7 + l * 3 + a.n) % cal.length], top = base + 0.6 + alto
        const teito = this._teito(p, alto)
        for (let i = 0; i < l; i++) {
          const u = p[i], v = p[(i + 1) % l], w = u.distanceTo(v)
          P.push(u.x, base, u.y, v.x, top, v.y, v.x, base, v.y, u.x, base, u.y, u.x, top, u.y, v.x, top, v.y)
          M.push(0, -0.6, w, w, alto, w, w, -0.6, w, 0, -0.6, w, 0, alto, w, w, alto, w)
          for (let r = 0; r < 6; r++) CO.push(...c)
        }
        const uv = (x, z) => TU.push((x - tx) / m.T, 1 - (z - tz) / m.T)
        for (const t of teito) {
          const [a, b, d] = t
          if ((b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]) < 0) t.reverse() // face up
          for (const [x, y, z] of t) { T.push(x, top + y, z); uv(x, z) }
        }
      }
      if (!P.length) continue
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aMuro', new THREE.Float32BufferAttribute(M, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(CO, 3))
      g.computeVertexNormals()
      const r = new THREE.BufferGeometry()
      r.setAttribute('position', new THREE.Float32BufferAttribute(T, 3)); r.setAttribute('uv', new THREE.Float32BufferAttribute(TU, 2)); r.computeVertexNormals()
      a.casas = new THREE.Group()
      a.teitos = this._aire(new THREE.MeshLambertMaterial({ map: a.mesh.material.map }))
      for (const o of [new THREE.Mesh(g, mat), new THREE.Mesh(r, a.teitos)]) { o.castShadow = o.receiveShadow = true; a.casas.add(o) }
      this.escena.add(a.casas)
    }
  }
  // Four-sided low houses get a hipped tile roof; the rest stay flat. The roof keeps its real photo.
  _teito(p, alto) {
    if (p.length === 4 && alto < 13) {
      const [a, b, c, d] = p, l1 = a.distanceTo(b), l2 = b.distanceTo(c)
      const [e, f, g, h] = l1 >= l2 ? [a, b, c, d] : [b, c, d, a], L = Math.max(l1, l2), A = Math.min(l1, l2)
      if (A > 4 && A < 16) {
        const y = A * 0.2, r = Math.min((A / 2) / L, 0.48), m1 = h.clone().add(e).multiplyScalar(0.5), m2 = f.clone().add(g).multiplyScalar(0.5)
        const x1 = m1.clone().lerp(m2, r), x2 = m2.clone().lerp(m1, r), v = (q, k = 0) => [q.x, k, q.y]
        return [[v(e), v(x2, y), v(f)], [v(e), v(x1, y), v(x2, y)], [v(g), v(x1, y), v(h)], [v(g), v(x2, y), v(x1, y)], [v(h), v(x1, y), v(e)], [v(f), v(x2, y), v(g)]]
      }
    }
    return THREE.ShapeUtils.triangulateShape(p.slice(), []).map((t) => t.map((i) => [p[i].x, 0, p[i].y]))
  }

  _arbores(q) {
    const m = this.m
    // Three crowns, from eight lobes for the near trees to one for the far ones.
    const copa = (d, bolas) => {
      const b = new THREE.IcosahedronGeometry(1, d).attributes.position, P = [], v = new THREE.Vector3()
      for (const [x, y, z, r, a] of bolas) for (let i = 0; i < b.count; i++) {
        v.fromBufferAttribute(b, i)
        const k = 0.86 + 0.28 * Math.sin(v.x * 4.1 + v.y * 3.7 + x * 9) * Math.cos(v.z * 4.3 - v.y * 2.9 + y * 7)
        P.push(x + v.x * r * k, y + v.y * a * k, z + v.z * r * k)
      }
      const g = new THREE.BufferGeometry(), p = new THREE.Float32BufferAttribute(P, 3)
      g.setAttribute('position', p); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.length, 3))
      const no = g.attributes.normal // round normals: a crown should not show its facets
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.y = (v.y - 0.3) * 1.6; v.normalize(); no.setXYZ(i, v.x, v.y, v.z) }
      return g
    }
    const mat = this._aire(new THREE.MeshLambertMaterial(), (s) => {
      s.uniforms.uLonxe = mat.userData.lonxe
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aArb; attribute vec3 aCor; uniform vec3 uFoco; uniform float uCopas; varying vec3 vCor; varying vec3 vLoc;')
        .replace('#include <begin_vertex>', `
 float d = distance(cameraPosition, vec3(aArb.x, aArb.y, aArb.z)); float e = 1.0 - smoothstep(uCopas * 0.72, uCopas, d);
 float g = fract(aArb.x * 0.137 + aArb.z * 0.219) * 6.283; mat2 R = mat2(cos(g), -sin(g), sin(g), cos(g));
 float an = aArb.w * (0.21 + 0.10 * fract(aArb.x * 0.71)) + 1.3;
 vec3 transformed = vec3(R * position.xz * an, 0.0).xzy; transformed.y = (position.y * 0.98 - 0.06) * aArb.w * e; transformed.xz *= e;
 transformed += aArb.xyz; vCor = aCor; vLoc = position;`)
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vCor; varying vec3 vLoc;\nvoid main() {').replace('#include <color_fragment>', `
 float n = rn(vMundo.xz * 0.9 + vMundo.y * 0.7) * 0.5 + rn(vMundo.xy * 2.3 + vMundo.z * 1.9) * 0.5;
 { float bo = abs(dot(normalize(vNormal), normalize(vViewPosition))); if (bo < 0.42 && rn(vMundo.xz * 3.1 + vMundo.y * 2.7) > 0.35 + bo) discard; } // ragged edge
 diffuseColor.rgb = vCor * (0.62 + 0.75 * smoothstep(0.05, 1.0, vLoc.y)) * (0.55 + 0.9 * n);`)
    })
    mat.userData.lonxe = { value: 0 }
    // Lobes as [x, height, z, radius, half height] of a crown one unit tall.
    const G = [
      copa(this.movil ? 0 : 1, [[0, 0.86, 0, 0.42, 0.15], [0.38, 0.68, 0.16, 0.5, 0.15], [-0.34, 0.7, -0.22, 0.48, 0.14], [0.06, 0.55, -0.46, 0.5, 0.14], [-0.22, 0.47, 0.42, 0.55, 0.15], [0.44, 0.4, -0.2, 0.48, 0.13], [0, 0.3, 0, 0.62, 0.2], [0, 0.1, 0, 0.1, 0.16]]),
      copa(0, [[0.05, 0.76, 0, 0.55, 0.24], [0.28, 0.46, 0.2, 0.7, 0.24], [-0.3, 0.4, -0.18, 0.72, 0.28]]),
      copa(0, [[0, 0.52, 0, 0.92, 0.46]]), // a few pixels tall
    ], D = 4, C = m.T / D
    let k = 0
    const c = new THREE.Color()
    for (const a of this.anacos) {
      const n = q[k] + q[k + 1] * 65536; k += 2
      const tx = a.i * m.T - m.ox, tz = a.j * m.T - m.oz, celas = Array.from({ length: D * D }, () => [])
      for (let e = 0; e < n; e++, k += 4) {
        const x = q[k] / 60, z = q[k + 1] / 60
        celas[Math.min(D - 1, (z / C) | 0) * D + Math.min(D - 1, (x / C) | 0)].push(k)
      }
      celas.forEach((l, i) => {
        if (!l.length) return
        const A = new Float32Array(l.length * 4), B = new Float32Array(l.length * 3)
        l.forEach((o, e) => {
          const x = tx + q[o] / 60, z = tz + q[o + 1] / 60, v = q[o + 3]
          A.set([x, this.chan(x, z), z, (q[o + 2] & 511) / 10], e * 4)
          c.setRGB(((v >> 11) * 8 + 4) / 255, (((v >> 5) & 63) * 4 + 2) / 255, ((v & 31) * 8 + 4) / 255, THREE.SRGBColorSpace)
          B.set([c.r * 1.5 + 0.012, c.g * 1.6 + 0.016, c.b * 1.1 + 0.004], e * 3)
        })
        const cx = tx + ((i % D) + 0.5) * C, cz = tz + (Math.floor(i / D) + 0.5) * C
        const iA = new THREE.InstancedBufferAttribute(A, 4), iB = new THREE.InstancedBufferAttribute(B, 3)
        const niveis = G.map((b) => {
          const g = new THREE.InstancedBufferGeometry(); g.index = b.index
          g.attributes = { ...b.attributes, aArb: iA, aCor: iB }; g.instanceCount = l.length
          g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, this.chan(cx, cz) + 10, cz), C * 0.72 + 90)
          const o = new THREE.Mesh(g, mat); o.visible = false; o.receiveShadow = true
          o.customDepthMaterial = this._sombraArbore ??= this._profundidade()
          this.escena.add(o); return o
        })
        this.bosque.push({ cx, cz, y: this.chan(cx, cz), niveis })
      })
    }
  }
  _profundidade() {
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })
    d.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aArb;')
        .replace('#include <begin_vertex>', 'float an = aArb.w * 0.22 + 0.9; vec3 transformed = vec3(position.x * an, (position.y * 0.98 - 0.06) * aArb.w, position.z * an) + aArb.xyz;')
    }
    return d
  }

  _ruta() {
    // Smoothed centre line on the ground.
    const pts = this.m.eixo, n = pts.length
    const media = (r) => pts.map((_, i) => { let x = 0, z = 0, c = 0; for (let e = Math.max(0, i - r); e <= Math.min(n - 1, i + r); e++) { x += pts[e][0]; z += pts[e][1]; c++ } return [x / c, z / c] })
    this.eixo = pts; this.liso = media(14)
    const P = [], L = [], S = [], I = []
    const d = pts.map((_, i) => i * this.m.paso)
    const fino = [], eixo = media(1)
    for (let i = 0; i < n - 1; i++) for (let e = 0; e < 4; e++) { const t = e / 4, a = eixo[i], b = eixo[i + 1]; fino.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, d[i] + (d[i + 1] - d[i]) * t]) }
    fino.forEach((p, i) => {
      const a = fino[Math.max(0, i - 2)], b = fino[Math.min(fino.length - 1, i + 2)], w = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const nx = -(b[1] - a[1]) / w, nz = (b[0] - a[0]) / w
      const y = Math.max(this.chan(p[0], p[1]), this.chan(p[0] + nx * 3, p[1] + nz * 3), this.chan(p[0] - nx * 3, p[1] - nz * 3)) + 1.1
      for (const s of [-1, 1]) { P.push(p[0], y, p[1]); L.push(nx, nz, s); S.push(p[2]) }
      if (i) { const k = i * 2; I.push(k - 2, k - 1, k, k, k - 1, k + 1) }
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aLado', new THREE.Float32BufferAttribute(L, 3)); g.setAttribute('aDist', new THREE.Float32BufferAttribute(S, 1)); g.setIndex(I)
    this.cinta = { uCor: { value: new THREE.Color('#ffd21e') }, uGrosor: { value: 1 } }
    const mat = (tras) => new THREE.ShaderMaterial({
      uniforms: { ...this.u, ...this.cinta, uTras: { value: tras } }, transparent: true, side: THREE.DoubleSide, depthWrite: false,
      depthFunc: tras ? THREE.GreaterDepth : THREE.LessEqualDepth, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
      vertexShader: `attribute vec3 aLado; attribute float aDist; uniform float uGrosor; varying float vD; varying float vS; varying vec3 vW;
void main(){ float l = distance(cameraPosition, position); float g = (1.1 + l * 0.0036) * uGrosor; vec3 lado = vec3(aLado.x, 0.0, aLado.y);
 vec3 cara = normalize(cross(vec3(aLado.y, 0.0, -aLado.x), position - cameraPosition)); if (dot(cara, lado) < 0.0) cara = -cara;
 lado = normalize(mix(lado, cara, smoothstep(500.0, 2200.0, l))); // from afar it faces the camera, or it would vanish edge on
 vec3 p = position + lado * aLado.z * g; p.y += l * 0.0065;
 vD = aDist; vS = aLado.z; vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `varying float vD; varying float vS; varying vec3 vW; uniform vec3 uCor; uniform float uFeito; uniform float uTras; ${CEO}
void main(){ float b = abs(vS), w = fwidth(vS); float feito = step(vD, uFeito);
 vec3 c = mix(vec3(1.0), uCor, feito); c = mix(c, vec3(0.03, 0.05, 0.05), smoothstep(0.62 - w, 0.62 + w, b) * 0.75);
 float a = smoothstep(1.0, 1.0 - w * 1.5, b) * mix(0.72, 1.0, feito);
 gl_FragColor = vec4(aire(c * 1.05, vW, cameraPosition), a * mix(1.0, 0.4, uTras));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
    })
    for (const t of [1, 0]) { const o = new THREE.Mesh(g, mat(t)); o.frustumCulled = false; o.renderOrder = 5 + (1 - t); this.escena.add(o) }
  }

  /** Sun for a time of day in Baiona at the end of September, from 7.8 to 20.2. */
  hora(h) {
    const a = ((h - 14) / 12) * Math.PI, lat = 0.735, dec = -0.02
    const sy = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(a)
    const le = -Math.cos(dec) * Math.sin(a), no = Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(a)
    const s = this.u.uSol.value.set(le, Math.max(sy, 0.03), -no).normalize()
    const dia = suave(0.02, 0.5, s.y), oco = 1 - suave(0.06, 0.38, s.y)
    this.u.uCorSol.value.setRGB(1, 0.94 - 0.30 * oco, 0.84 - 0.50 * oco).multiplyScalar(0.75 + 0.3 * dia)
    this.u.uCenit.value.setRGB(0.05 + 0.05 * oco, 0.17 - 0.03 * oco, 0.48 - 0.18 * oco).multiplyScalar(0.55 + 0.6 * dia)
    this.u.uHorizonte.value.setRGB(0.36 + 0.46 * oco, 0.57 - 0.05 * oco, 0.84 - 0.42 * oco).multiplyScalar(0.62 + 0.38 * dia)
    this.u.uBruma.value = 0.000042 + 0.00004 * oco
    this.sol.color.copy(this.u.uCorSol.value); this.sol.intensity = 2.1 + 1.2 * dia
    this.ambiente.color.copy(this.u.uCenit.value).lerp(this.u.uHorizonte.value, 0.55); this.ambiente.groundColor.setRGB(0.20, 0.19, 0.13)
    this.ambiente.intensity = 2.1 + 0.9 * oco
    this.renderer.toneMappingExposure = 0.98 + 0.55 * oco
    this.sucia = true
  }

  tamano() {
    const c = this.canvas, w = c.clientWidth || 1, h = c.clientHeight || 1
    this.renderer.setPixelRatio(this.pr ?? Math.min(devicePixelRatio, this.movil ? 1.5 : 2)); this.renderer.setSize(w, h, false)
    this.camara.aspect = w / h; this.camara.updateProjectionMatrix()
    this.ancho = w; this.alto = h
  }

  /** One step down in quality, for devices that cannot keep up. */
  aforrar() {
    const R = this.renderer, p = R.getPixelRatio()
    if (p > 1) R.setPixelRatio(Math.max(1, p * 0.75)); else if (this.u.uCopas.value > 350) this.u.uCopas.value *= 0.75; else if (p > 0.7) R.setPixelRatio(p * 0.85)
    this.pr = R.getPixelRatio(); this.sucia = true
  }

  /** Moves the picture inside the frame: 0.2 shifts it a fifth of the canvas to the right / up. */
  lente(x, y) {
    const { ancho: w, alto: h } = this
    x || y ? this.camara.setViewOffset(w, h, -x * w, y * h, w, h) : this.camara.clearViewOffset()
  }

  /** Point of the route at distance d: [x, y, z]. */
  punto(d, linha = this.eixo) {
    const f = Math.min(Math.max(d / this.m.paso, 0), this.m.eixo.length - 1.001), i = f | 0, t = f - i
    const x = linha[i][0] + (linha[i + 1][0] - linha[i][0]) * t, z = linha[i][1] + (linha[i + 1][1] - linha[i][1]) * t
    return [x, this.chan(x, z), z]
  }

  /** Position on the canvas in CSS pixels, and whether the ground hides it. */
  proxectar(x, y, z) {
    const v = (this._v ??= new THREE.Vector3()).set(x, y, z).project(this.camara), c = this.camara.position
    let tapado = false
    for (let i = 1; i < 24 && !tapado; i++) { const t = i / 24; if (this.chan(c.x + (x - c.x) * t, c.z + (z - c.z) * t) > c.y + (y - c.y) * t + 3) tapado = true }
    return { x: ((v.x + 1) / 2) * this.ancho, y: ((1 - v.y) / 2) * this.alto, diante: v.z < 1, tapado }
  }

  mirar(cam, alvo) {
    const min = this.chan(cam[0], cam[2]) + 22
    this.camara.position.set(cam[0], Math.max(cam[1], min), cam[2]); this.camara.lookAt(...alvo)
    this.alvo = alvo
  }

  _detalle() {
    const c = this.camara.position, f = this.alvo ?? [0, 0, 0], L = this.movil ? [900, 1700] : [1500, 2600]
    let pedidos = 0
    for (const a of this.anacos) a.dist = Math.hypot(a.cx - c.x, a.cz - c.z) + Math.hypot(a.cx - f[0], a.cz - f[2])
    this.anacos.sort((a, b) => a.dist - b.dist) // nearest first, so what you look at sharpens first
    for (const a of this.anacos) {
      const m = this.m.T / 2, d = Math.hypot(Math.max(Math.abs(a.cx - c.x) - m, 0), Math.max(Math.abs(a.cz - c.z) - m, 0), Math.max(c.y - 300, 0) * 0.6)
      const s = d < L[0] * 0.55 ? 1 : d < L[1] ? 2 : 4
      if (s !== a.paso && pedidos < 2) { a.mesh.geometry = this._xeo(a, s); a.paso = s; pedidos++; if (s > 1 && a.xeo[1]) { a.xeo[1].dispose(); delete a.xeo[1] } }
      this._foto(a, !this.movil && d < 1 && this.m.detalle.includes(a.n) && c.y - f[1] < 260 ? 4096 : d < L[0] * 0.45 ? 2048 : 1024)
    }
    const R = this.u.uCopas.value, v = c.y > 1800 ? 0 : 1
    for (const b of this.bosque) {
      const d = Math.hypot(b.cx - c.x, b.cz - c.z, b.y - c.y) - 160
      const n = !v || d > R ? -1 : d < (this.movil ? 10 : 90) ? 0 : d < (this.movil ? 260 : 480) ? 1 : 2
      b.niveis.forEach((o, i) => { o.visible = i === n; o.castShadow = Math.hypot(b.cx - f[0], b.cz - f[2]) < (this.movil ? 260 : 450) })
    }
  }
  _foto(a, px) {
    if (a.px >= px || a.pide) return
    if ((this._cola ??= 0) >= 4) return
    a.pide = true; this._cola++
    new THREE.TextureLoader().loadAsync(`${this.base}foto-${a.n}-${px}.webp`).then((t) => {
      const vella = a.mesh.material.map
      a.mesh.material.map = this._tex(t); if (a.teitos) a.teitos.map = t
      vella.dispose(); a.px = px; this.sucia = true
    }, () => (a.px = px)).finally(() => { a.pide = false; this._cola-- })
  }
  /** True once every visible tile has its photo. */
  get completo() { return this.listo && !this._cola && this.anacos.every((a) => a.px) }

  render(t = 0) {
    if (!this.listo) return
    this.u.uHora.value = t
    this._detalle()
    const f = this.alvo ?? [0, 0, 0], c = this.camara.position, d = Math.hypot(c.x - f[0], c.y - f[1], c.z - f[2])
    const r = Math.min(Math.max(d * 1.15, 320), this.movil ? 700 : 1300), S = this.sol, k = this.u.uSol.value
    const q = ((2 * r) / S.shadow.mapSize.x) * 16 // snap to whole texels so the shadows do not swim, 16 at a time so they are not redrawn every frame
    const fx = Math.round(f[0] / q) * q, fz = Math.round(f[2] / q) * q
    this.mar0.position.x = c.x; this.mar0.position.z = c.z // the horizon stays a full circle around the viewer
    S.target.position.set(fx, f[1], fz); S.position.set(fx + k.x * 3000, f[1] + k.y * 3000, fz + k.z * 3000)
    Object.assign(S.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 600, far: 5400 }); S.shadow.camera.updateProjectionMatrix()
    const sombra = [fx, fz, r | 0, k.x.toFixed(3), k.y.toFixed(3), this.bosque.map((b) => b.niveis.findIndex((o) => o.visible)).join(''), this.anacos.reduce((a, b) => a + b.paso * (b.n + 1), 0)].join()
    if (sombra !== this._sombra) { this._sombra = sombra; this.renderer.shadowMap.needsUpdate = true } // half of the work, and only the water moves when idle
    this.renderer.render(this.escena, this.camara)
    this.sucia = false
  }
}
/** Flat photo map with the route, for browsers without WebGL. Returns ir(x, y), which moves the dot; board units. */
export async function plano(caixa, base = new URL('./', import.meta.url).href) {
  const m = await (await fetch(base + 'mapa.json')).json(), W = m.ox * 2, H = m.oz * 2, d = `M${m.eixo.map((p) => p.join(' ')).join('L')}`
  caixa.style.aspectRatio = `${W} / ${H}`
  caixa.innerHTML = `<img src="${base}plano.webp" alt="" style="display:block;width:100%"><svg viewBox="0 0 ${W} ${H}" style="position:absolute;inset:0;width:100%;height:100%"><g fill="none" stroke-linejoin="round" transform="translate(${m.ox} ${m.oz})"><path d="${d}" stroke="#0c1a1a" stroke-width="64"/><path d="${d}" stroke="#ffd21e" stroke-width="38"/><circle style="display:none" r="90" fill="#F0683C" stroke="#fff" stroke-width="30"/></g></svg>`
  const c = caixa.querySelector('circle')
  return (x, y) => { c.style.display = ''; c.setAttribute('cx', m.xy[0] + x * m.xy[1]); c.setAttribute('cy', m.xy[2] + y * m.xy[3]) }
}
function bilinear(S, w, u, v) {
  const a = u | 0, c = v | 0, x = u - a, y = v - c, q = c * w + a
  return (S[q] * (1 - x) + S[q + 1] * x) * (1 - y) + (S[q + w] * (1 - x) + S[q + w + 1] * x) * y
}
