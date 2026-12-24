/** The topographic map of a route: its top left corner in tiles of zoom Z, and its size in pixels. */
export type Plano = { x: number; y: number; ancho: number; alto: number }

export const Z = 16
export const TESELA = 256

/** Web Mercator, in tiles of zoom Z. */
export const tesela = (lon: number, lat: number): [number, number] => [
  ((lon + 180) / 360) * 2 ** Z,
  ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** Z,
]

/** Where a place falls on the map, in pixels. */
export function sitio({ x, y }: Plano, lon: number, lat: number): [number, number] {
  const [tx, ty] = tesela(lon, lat)
  return [(tx - x) * TESELA, (ty - y) * TESELA]
}
