// Minimal WebGL 1 helpers. Matrices are column-major Float32Array(16).
const M = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o },
  perspectiva(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]) },
  orto(l, r, b, t, n, f) { return new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, 2 / (n - f), 0, (l + r) / (l - r), (b + t) / (b - t), (n + f) / (n - f), 1]) },
  mirar(e, c, up = [0, 1, 0]) {
    const z = V.norm(V.sub(e, c)), x = V.norm(V.cruz(up, z)), y = V.cruz(z, x)
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, e), -V.dot(y, e), -V.dot(z, e), 1])
  },
  /** World point to CSS pixels: [x, y, w]; w <= 0 is behind the camera. */
  proxectar(m, [x, y, z], ancho, alto) { const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5 + 0.5) * ancho, (0.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * 0.5) * alto, w] },
}
const V = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cruz: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l) }, mix: (a, b, t) => a.map((v, i) => v + (b[i] - v) * t),
}
/** Context or null; the caller must show its designed fallback on null. */
const contexto = (canvas, op = {}) => canvas.getContext('webgl', { antialias: true, alpha: true, ...op }) ?? canvas.getContext('experimental-webgl', op)
function programa(gl, vs, fs) {
  const p = gl.createProgram()
  for (const [tipo, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
    gl.attachShader(p, s)
  }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p))
  const u = {}, a = {}
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n) }
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) { const n = gl.getActiveAttrib(p, i).name; a[n] = gl.getAttribLocation(p, n) }
  return { p, u, a }
}
function buffer(gl, datos, tipo = gl.ARRAY_BUFFER) { const b = gl.createBuffer(); gl.bindBuffer(tipo, b); gl.bufferData(tipo, datos, gl.STATIC_DRAW); return b }
/** Binds interleaved float attributes: atributos(gl, prog, buf, [['pos', 3], ['cor', 3]]). */
function atributos(gl, prog, buf, campos) {
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  const paso = campos.reduce((s, c) => s + c[1], 0) * 4
  let o = 0
  for (const [n, t] of campos) { if (prog.a[n] >= 0) { gl.enableVertexAttribArray(prog.a[n]); gl.vertexAttribPointer(prog.a[n], t, gl.FLOAT, false, paso, o) } o += t * 4 }
}
/** Terrain heights as a texture; the red channel is height / DATOS.max, linear filtered. */
function texturaRelevo(gl) {
  const t = gl.createTexture(), n = DATOS.n, b = atob(DATOS.relevo), d = new Uint8Array(b.length)
  for (let i = 0; i < d.length; i++) d[i] = b.charCodeAt(i)
  gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, n, n, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, d)
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
  return t
}
/** Matches the canvas to its CSS size with the pixel ratio capped; returns [cssWidth, cssHeight]. */
function axustar(canvas, tope = 2) {
  const w = canvas.clientWidth, h = canvas.clientHeight, k = Math.min(devicePixelRatio || 1, tope)
  if (canvas.width !== Math.round(w * k) || canvas.height !== Math.round(h * k)) { canvas.width = Math.round(w * k); canvas.height = Math.round(h * k) }
  return [w, h]
}
