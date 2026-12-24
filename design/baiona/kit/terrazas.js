// Card terraces from a height grid, watertight by construction: each grid triangle is cut by the level lines,
// so neighbours always share the same cut points. No contour chaining and no polygon filling.
/** Gaussian blur, in cells, with clamped borders. */
function suavizar(H, n, sigma) {
  const r = Math.ceil(sigma * 2.5), w = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma))), t = w.reduce((a, b) => a + b)
  const paso = (A, dx, dy) => {
    const B = new Float32Array(n * n)
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let s = 0
      for (let k = -r; k <= r; k++) s += w[k + r] * A[Math.min(n - 1, Math.max(0, j + k * dy)) * n + Math.min(n - 1, Math.max(0, i + k * dx))]
      B[j * n + i] = s / t
    }
    return B
  }
  return paso(paso(H, 1, 0), 0, 1)
}
/** Height grid of size n sampled from `altura(x, y)` (0..1) and blurred: about 1.6 cells removes the 8-bit steps. */
function grella(altura, n, sigma = 1.6) {
  const H = new Float32Array(n * n)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) H[j * n + i] = altura(i / (n - 1), j / (n - 1))
  return suavizar(H, n, sigma)
}
/**
 * cotas: rising ground heights where a new sheet starts; cotas[0] is the coast. Sheet k has its top at altos[k].
 * Returns { tapas, muros }, triangles facing out (counter-clockwise from outside, y up, x and z 0..1 with z to the south):
 *   tapas: x, y, z, k            (normal is up)
 *   muros: x, y, z, nx, nz, k, v (v is 1 at the top edge and 0 at the foot; the smooth normal makes the curve look round)
 * The border of the square is open: draw the model's cut side separately with nivelEn().
 */
function terrazas(H, n, cotas, altos, base = 0) {
  const tapas = [], muros = [], g = 1 / (n - 1)
  const grad = (x, z) => {
    const h = (a, b) => { const i = Math.min(n - 1, Math.max(0, a)), j = Math.min(n - 1, Math.max(0, b)), i0 = Math.min(n - 2, i | 0), j0 = Math.min(n - 2, j | 0), u = i - i0, v = j - j0, k = j0 * n + i0; return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + n] * (1 - u) + H[k + n + 1] * u) * v }
    const a = x * (n - 1), b = z * (n - 1), gx = h(a + 1, b) - h(a - 1, b), gz = h(a, b + 1) - h(a, b - 1), l = Math.hypot(gx, gz) || 1
    return [-gx / l, -gz / l] // downhill
  }
  // Same two ends in the same order for both triangles that share an edge, so the cut point is bit for bit equal.
  const corte = (p, q, c) => { if (p[0] > q[0] || (p[0] === q[0] && p[1] > q[1])) [p, q] = [q, p]; const t = (c - p[2]) / (q[2] - p[2]); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, c] }
  const tri = (a, b, c) => {
    const lo = Math.min(a[2], b[2], c[2]), hi = Math.max(a[2], b[2], c[2])
    if (hi < cotas[0]) return
    for (let k = 0; k < cotas.length; k++) {
      const c0 = cotas[k], c1 = cotas[k + 1] ?? Infinity
      if (c0 > hi) break
      if (c1 <= lo) continue
      // part of the triangle with c0 <= h < c1
      let poli = [a, b, c]
      for (const [lim, sobre] of [[c0, true], [c1, false]]) {
        if (sobre ? lo >= lim : hi < lim) continue
        const fóra = []
        for (let i = 0; i < poli.length; i++) {
          const p = poli[i], q = poli[(i + 1) % poli.length], dp = sobre ? p[2] >= lim : p[2] < lim, dq = sobre ? q[2] >= lim : q[2] < lim
          if (dp) fóra.push(p)
          if (dp !== dq) fóra.push(corte(p, q, lim))
        }
        poli = fóra
      }
      const y = altos[k]
      for (let i = 1; i + 1 < poli.length; i++) for (const p of [poli[0], poli[i], poli[i + 1]]) tapas.push(p[0], y, p[1], k)
      if (lo < c0) {
        // the level line crosses here: one wall quad, from the point where the outline leaves the high side to where it returns
        let sae, entra
        for (const [p, q] of [[a, b], [b, c], [c, a]]) { const dp = p[2] >= c0, dq = q[2] >= c0; if (dp && !dq) sae = corte(p, q, c0); if (!dp && dq) entra = corte(p, q, c0) }
        const y0 = k ? altos[k - 1] : base, s = grad(sae[0], sae[1]), e = grad(entra[0], entra[1])
        const v = (p, m, alto) => muros.push(p[0], alto ? y : y0, p[1], m[0], m[1], k, alto)
        v(sae, s, 1); v(sae, s, 0); v(entra, e, 0); v(sae, s, 1); v(entra, e, 0); v(entra, e, 1)
      }
    }
  }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const p = (a, b) => [(i + a) * g, (j + b) * g, H[(j + b) * n + i + a]], A = p(0, 0), B = p(1, 0), C = p(1, 1), D = p(0, 1)
    if ((i + j) & 1) { tri(A, D, C); tri(A, C, B) } else { tri(A, D, B); tri(B, D, C) }
  }
  return { tapas: new Float32Array(tapas), muros: new Float32Array(muros) }
}
/** Top of the sheet at ground height h, or base under the coast. */
const nivelEn = (h, cotas, altos, base = 0) => { let k = -1; while (k + 1 < cotas.length && h >= cotas[k + 1]) k++; return k < 0 ? base : altos[k] }
