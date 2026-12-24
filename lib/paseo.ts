/**
 * Geometry of the drawn walk on the home page. It must match `design/baiona/ilustracion/perfil.js`, which painted the
 * pictures: heights are real (ALTURA units per metre), lengths are wide at the places with a story and tighter in between.
 */
const ALTURA = 1.6
/** Units per metre along the route: [metre, scale]. */
const LARGO = [[0, 1.5], [1000, 1.5], [1500, 0.6], [7900, 0.6], [8150, 1], [8800, 1], [9100, 0.6], [10500, 0.6], [10700, 1.1], [11300, 1.1], [11600, 0.6], [13700, 0.6], [14100, 1.3], [16000, 1.3]]
const PASO = 10

export const lim = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b)
export const suave = (x: number) => lim(x) ** 2 * (3 - 2 * lim(x))

/** Value at x of a line given by its points, and flat outside them. */
function interpolar(l: number[][], x: number) {
  let i = 1
  while (i < l.length - 1 && x > l[i][0]) i++
  const [[a, u], [b, v]] = [l[i - 1], l[i]]
  return u + (v - u) * lim((x - a) / (b - a))
}

export function xeometria({ paso, altitudes }: { paso: number; altitudes: number[] }) {
  const fin = (altitudes.length - 1) * paso
  const alt = (d: number) => {
    const t = lim(d, 0, fin) / paso
    const i = Math.min(Math.floor(t), altitudes.length - 2)
    return altitudes[i] + (altitudes[i + 1] - altitudes[i]) * (t - i)
  }

  const xs = [0]
  for (let d = PASO; d <= fin; d += PASO) xs.push(xs.at(-1)! + PASO * interpolar(LARGO, d - PASO / 2))
  const ultimo = xs.length - 1
  const largo = xs[ultimo]
  /** From metres of route to units of the drawing. */
  const xDe = (d: number) => {
    if (d <= 0) return d * 1.5
    const i = Math.floor(d / PASO)
    return i >= ultimo ? largo + (d - ultimo * PASO) * 1.3 : xs[i] + (xs[i + 1] - xs[i]) * (d / PASO - i)
  }
  /** And back. */
  const dX = (x: number) => {
    if (x <= 0) return x / 1.5
    if (x >= largo) return ultimo * PASO + (x - largo) / 1.3
    let [a, b] = [0, ultimo]
    while (b - a > 1) {
      const m = (a + b) >> 1
      if (xs[m] <= x) a = m
      else b = m
    }
    return (a + (x - xs[a]) / (xs[b] - xs[a])) * PASO
  }

  // One height every 10 units, smoothed over about 60.
  const n = Math.ceil((largo + 3600) / 10)
  const alturas = Array.from({ length: n }, (_, i) => alt(dX(i * 10 - 1800)))
  const pesos = Array.from({ length: 13 }, (_, k) => Math.exp(-(((k - 6) / 2.6) ** 2) / 2))
  const suma = pesos.reduce((a, b) => a + b)
  const chan = alturas.map((_, i) => (-ALTURA * pesos.reduce((t, w, k) => t + w * alturas[lim(i + k - 6, 0, n - 1)], 0)) / suma)
  /** Height of the ground at x, negative upwards. */
  const solo = (x: number) => {
    const t = lim((x + 1800) / 10, 0, n - 1.001)
    const i = Math.floor(t)
    const f = t - i
    return chan[i] + (chan[i + 1] - chan[i]) * (0.5 * f + 0.5 * suave(f))
  }

  // Pictures of the ground, one every `w` units from x0. Each knows its own top and height.
  const [x0, w] = [-1250, 1050]
  const pezas = Array.from({ length: Math.ceil((largo + 2500) / w) }, (_, i) => {
    const x = x0 + i * w
    let [a, b] = [Infinity, -Infinity]
    for (let u = x; u <= x + w; u += 10) [a, b] = [Math.min(a, solo(u)), Math.max(b, solo(u))]
    return { x, y: Math.floor(a - 400), h: Math.ceil(b - a + 660) }
  })
  // Hills behind: how fast they pass and how wide they are.
  const fondo = [
    { nome: 'lonxe', f: 0.12, x: -1100, w: Math.ceil(largo * 0.12 + 2500), y: -200, h: 440, n: 1, solpor: [0] },
    { nome: 'medio', f: 0.38, x: -1100, w: Math.ceil(largo * 0.38 + 2500), y: -276, h: 640, n: 4, solpor: [2, 3] },
  ]
  return { fin, alt, largo, xDe, dX, solo, x0, w, pezas, fondo, hora: (d: number) => 9 + 10.2 * lim(d / fin) }
}

/** Between which two values of a list ordered by hour we are, and how far. */
export function entre<T>(lista: [number, T][], h: number): [T, T, number] {
  let i = 1
  while (i < lista.length - 1 && h > lista[i][0]) i++
  return [lista[i - 1][1], lista[i][1], lim((h - lista[i - 1][0]) / (lista[i][0] - lista[i - 1][0]))]
}
