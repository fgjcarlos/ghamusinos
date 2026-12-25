import { PASO, distancia, suavizar, type Mostra } from './ruta.ts'

export type Vista = { centro: [number, number]; rumbo: number }

function rumbo(a: readonly number[], b: readonly number[]) {
  const x = (b[0] - a[0]) * Math.cos((a[1] * Math.PI) / 180)
  return (Math.atan2(x, b[1] - a[1]) * 180) / Math.PI
}

/**
 * Camera for any distance along the route. It depends only on the distance, so
 * playing and scrubbing show the same view. Bends are averaged out so it glides:
 * the faster it goes, the more they have to be, and that is `amplo`.
 */
export function camara(mostras: Mostra[], amplo = 1) {
  const lon = suavizar(mostras.map((m) => m[0]), 15 * amplo)
  const lat = suavizar(mostras.map((m) => m[1]), 15 * amplo)
  const punto = (i: number) => [lon[i], lat[i]] as const
  const fin = mostras.length - 1

  // Heading 400 m ahead (times `amplo`), unwrapped so that averaging never crosses the 180/-180 jump.
  const lonxe = 40 * amplo
  let previo = 0
  const rumbos = mostras.map((_, i) => {
    const [a, b] = [punto(Math.max(0, Math.min(i, fin - lonxe))), punto(Math.min(i + lonxe, fin))]
    if (distancia(a, b) > 20) previo += ((((rumbo(a, b) - previo) % 360) + 540) % 360) - 180
    return previo
  })
  const suaves = suavizar(rumbos, lonxe)

  return (d: number): Vista => {
    const x = Math.min(Math.max(d / PASO, 0), fin)
    const [i, j, t] = [Math.floor(x), Math.ceil(x), x % 1]
    const entre = (v: number[]) => v[i] + (v[j] - v[i]) * t
    return { centro: [entre(lon), entre(lat)], rumbo: entre(suaves) }
  }
}
