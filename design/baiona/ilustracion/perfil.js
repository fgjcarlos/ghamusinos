// Ground line of the drawn walk, from the real profile. Needs the kit's datos.js and ruta.js.
// Heights are real everywhere (PA units per metre). Lengths are wide at the places with a story and tighter in between: use xDe and dX to go from metres to units and back.
const PA = 1.6
const LARGO = (() => { // units per metre along the route: [metre, scale]
  const p = [[0, 1.5], [1000, 1.5], [1500, 0.6], [7900, 0.6], [8150, 1], [8800, 1], [9100, 0.6], [10500, 0.6], [10700, 1.1], [11300, 1.1], [11600, 0.6], [13700, 0.6], [14100, 1.3], [16000, 1.3]]
  return (d) => { let i = 1; while (i < p.length - 1 && d > p[i][0]) i++; const [a, u] = p[i - 1], [b, v] = p[i]; return u + (v - u) * Math.min(1, Math.max(0, (d - a) / (b - a))) }
})()
const XS = (() => { const t = [0]; for (let d = 10; d <= FIN; d += 10) t.push(t.at(-1) + 10 * LARGO(d - 5)); return t })(), XF = XS.at(-1)
const xDe = (d) => { if (d <= 0) return d * 1.5; const t = d / 10, i = t | 0; return i >= XS.length - 1 ? XF + (d - (XS.length - 1) * 10) * 1.3 : XS[i] + (XS[i + 1] - XS[i]) * (t - i) }
const dX = (x) => { if (x <= 0) return x / 1.5; if (x >= XF) return (XS.length - 1) * 10 + (x - XF) / 1.3; let a = 0, b = XS.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (XS[m] <= x) a = m; else b = m } return (a + (x - XS[a]) / (XS[b] - XS[a])) * 10 }
const SOLO = (() => { // one height every 10 units, smoothed over about 60
  const n = Math.ceil((XF + 3600) / 10), alt = Array.from({ length: n }, (_, i) => estado(dX(i * 10 - 1800)).alt), g = Array.from({ length: 13 }, (_, k) => Math.exp(-(((k - 6) / 2.6) ** 2) / 2)), s = g.reduce((a, b) => a + b)
  return alt.map((_, i) => -PA * g.reduce((t, w, k) => t + w * alt[Math.min(n - 1, Math.max(0, i + k - 6))], 0) / s)
})()
const solo = (x) => { const t = Math.min(Math.max((x + 1800) / 10, 0), SOLO.length - 1.001), i = t | 0, f = t - i, u = f * f * (3 - 2 * f); return SOLO[i] + (SOLO[i + 1] - SOLO[i]) * (0.5 * f + 0.5 * u) }
const horaDe = (d) => 9 + 10.2 * Math.min(1, Math.max(0, d / FIN))
// Pictures of the ground: one every TW units from T0. Each knows its own top and height.
const T0 = -1250, TW = 1050, TN = Math.ceil((XF + 2500) / TW)
const LAXES = Array.from({ length: TN }, (_, i) => { const x0 = T0 + i * TW; let a = 1e9, b = -1e9; for (let x = x0; x <= x0 + TW; x += 10) { a = Math.min(a, solo(x)); b = Math.max(b, solo(x)) } return { x0, y0: Math.floor(a - 400), h: Math.ceil(b - a + 660) } })
// Hills behind: how fast they pass and how wide they are.
const MEDIO = { f: 0.38, x0: -1100, w: Math.ceil(XF * 0.38 + 2500), y0: -300, h: 640, n: 4 }, LONXE = { f: 0.12, x0: -1100, w: Math.ceil(XF * 0.12 + 2500), y0: -200, h: 440, n: 1 }
