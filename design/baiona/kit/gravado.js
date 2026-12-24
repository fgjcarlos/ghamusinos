// Prints the 3D models of modelos.js as flat ink shapes for the poster direction. Needs gl.js (V) and modelos.js.
// const g = gravado(MODELOS.virxe, { alto: 300, tintas }); g.debuxar(ctx, x, y) puts the ground centre of the model at (x, y).
// Print once and keep the result: it rasterises with a depth buffer, so it is not for every frame.
// xiro turns the model, picado tilts the view down (radians). tintas: { material: [light, mid, shade] }; `*` is the fallback.
// Light comes from the upper left. escala is the pixel ratio of the canvas it is drawn on.
function gravado(partes, { xiro = 0.6, picado = 0.2, alto = 200, tintas = {}, escala = Math.min(devicePixelRatio || 1, 2) } = {}) {
  const c = Math.cos(xiro), s = Math.sin(xiro), cp = Math.cos(picado), sp = Math.sin(picado), L = V.norm([-0.62, 0.62, 0.48])
  const caras = []
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (const p of partes) {
    const ton = (tintas[p.m] ?? tintas['*']).map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)))
    const v = []
    for (let k = 0; k < p.v.length; k += 3) {
      const x = p.v[k] / 1000, y = p.v[k + 1] / 1000, z = p.v[k + 2] / 1000, b = z * c - x * s
      const q = [x * c + z * s, y * cp - b * sp, b * cp + y * sp]
      v.push(q); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1])
    }
    for (let k = 0; k < p.i.length; k += 3) {
      const t = [v[p.i[k]], v[p.i[k + 1]], v[p.i[k + 2]]], n = V.norm(V.cruz(V.sub(t[1], t[0]), V.sub(t[2], t[0])))
      if (n[2] <= 0) continue
      const luz = V.dot(n, L)
      caras.push([t, ton[luz > 0.55 ? 0 : luz > 0.12 ? 1 : 2]])
    }
  }
  const SS = 3, k = alto / (y1 - y0), K = k * escala * SS, W = Math.ceil((x1 - x0) * K) + SS * 2, H = Math.ceil((y1 - y0) * K) + SS * 2
  const fondo = new Float32Array(W * H).fill(-Infinity), cheo = document.createElement('canvas')
  cheo.width = W; cheo.height = H
  const x = cheo.getContext('2d'), img = x.createImageData(W, H), D = img.data
  for (const [t, cor] of caras) {
    const [a, b, d] = t.map((q) => [(q[0] - x0) * K + SS, (y1 - q[1]) * K + SS, q[2]])
    const area = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])
    if (!area) continue
    const i0 = Math.max(0, Math.floor(Math.min(a[0], b[0], d[0]))), i1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], d[0])))
    const j0 = Math.max(0, Math.floor(Math.min(a[1], b[1], d[1]))), j1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], d[1])))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = i + 0.5, py = j + 0.5
      const u = ((px - a[0]) * (d[1] - a[1]) - (py - a[1]) * (d[0] - a[0])) / area, w = ((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])) / area
      if (u < 0 || w < 0 || u + w > 1) continue
      const z = a[2] + u * (b[2] - a[2]) + w * (d[2] - a[2]), o = j * W + i
      if (z <= fondo[o]) continue
      fondo[o] = z; D[o * 4] = cor[0]; D[o * 4 + 1] = cor[1]; D[o * 4 + 2] = cor[2]; D[o * 4 + 3] = 255
    }
  }
  x.putImageData(img, 0, 0)
  const tela = document.createElement('canvas')
  tela.width = Math.ceil(W / SS); tela.height = Math.ceil(H / SS)
  const f = tela.getContext('2d'); f.imageSmoothingQuality = 'high'; f.drawImage(cheo, 0, 0, W / SS, H / SS)
  const e = 1 / escala
  return {
    tela, ancho: (x1 - x0) * k, alto,
    /** Ground centre at (px, py); espello flips it left to right. */
    debuxar(ctx, px, py, espello = false) {
      ctx.save(); ctx.translate(px, py); if (espello) ctx.scale(-1, 1)
      ctx.drawImage(tela, x0 * k - e, -y1 * k - e, tela.width * e, tela.height * e); ctx.restore()
    },
  }
}
