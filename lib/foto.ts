import { AJAXError, addProtocol } from 'maplibre-gl'

/** From `pnpm fondo`, in zoom 14 tiles: the corner and side of the pictures, and the margin without live photo. */
export type Fondo = { x: number; y: number; lado: number; marxe: number }

type Orixe = 'foto' | 'fondo' | 'mestura'
const Z = 14
const T = 256

const pnoa = (z: number, x: number, y: number) =>
  `https://www.ign.es/wmts/pnoa-ma?service=WMTS&request=GetTile&version=1.0.0&layer=OI.OrthoimageCoverage&style=default&tilematrixset=GoogleMapsCompatible&format=image/jpeg&tilematrix=${z}&tilerow=${y}&tilecol=${x}`

async function imaxe(url: string) {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`)
  return createImageBitmap(await r.blob())
}

function lenzo(ancho: number, alto: number) {
  const c = Object.assign(document.createElement('canvas'), { width: ancho, height: alto })
  return c.getContext('2d', { willReadFrequently: true })!
}

/**
 * The aerial photo as one layer of tiles, `foto://{z}/{x}/{y}`. PNOA is a photo only from zoom 14 and only
 * over Spain; the rest comes from two pictures made by `pnpm fondo`. The tiles are put together here and not
 * as map layers because each layer is drawn again on every piece of terrain, and that halves the frame rate.
 */
export function prepararFoto(slug: string, { x: x0, y: y0, lado, marxe }: Fondo) {
  let mar: { imaxe: ImageBitmap; alfa: Uint8ClampedArray } | undefined
  let fondo: ImageBitmap | undefined
  // Without the pictures the photo still works, with its patches.
  const listas = Promise.all([imaxe(`/rutas/${slug}/fondo.webp`), imaxe(`/rutas/${slug}/mar.webp`)]).then(([f, m]) => {
    const c = lenzo(m.width, m.height)
    c.drawImage(m, 0, 0)
    mar = { imaxe: m, alfa: c.getImageData(0, 0, m.width, m.height).data }
    fondo = f
  }).catch(() => {})

  function orixe(z: number, x: number, y: number): Orixe {
    if (!fondo || !mar) return 'foto'
    if (z < Z) return 'fondo'
    const n = 2 ** (z - Z)
    const [u, v] = [x / n - x0, y / n - y0]
    if (Math.min(u, v) < marxe || Math.max(u, v) >= lado - marxe) return 'fondo'
    const p = mar.imaxe.width / lado
    // One pixel more on each side: the cover is smoothed when it is enlarged.
    const [a, b] = [Math.floor(u * p) - 1, Math.floor(v * p) - 1]
    const [c, d] = [Math.ceil((u + 1 / n) * p), Math.ceil((v + 1 / n) * p)]
    let [min, max] = [255, 0]
    for (let j = b; j <= d; j++) {
      for (let i = a; i <= c; i++) {
        const alfa = mar.alfa[(j * mar.imaxe.width + i) * 4 + 3]
        min = Math.min(min, alfa)
        max = Math.max(max, alfa)
      }
    }
    return max < 4 ? 'foto' : min > 251 ? 'fondo' : 'mestura'
  }

  function pintar(c: CanvasRenderingContext2D, img: ImageBitmap, z: number, x: number, y: number) {
    const k = 2 ** (z - Z) * T
    c.drawImage(img, x0 * k - x * T, y0 * k - y * T, lado * k, lado * k)
  }

  addProtocol('foto', async ({ url }, { signal }) => {
    const [z, x, y] = url.slice('foto://'.length).split('/').map(Number)
    await listas
    const de = orixe(z, x, y)
    const c = de === 'foto' ? undefined : lenzo(T, T)
    if (de !== 'fondo') {
      const r = await fetch(pnoa(z, x, y), { signal })
      if (!r.ok) throw new AJAXError(r.status, r.statusText, r.url, await r.blob())
      if (!c) return { data: await r.arrayBuffer(), cacheControl: r.headers.get('cache-control'), expires: r.headers.get('expires') }
      c.drawImage(await createImageBitmap(await r.blob()), 0, 0)
      pintar(c, mar!.imaxe, z, x, y)
    } else {
      c!.fillStyle = NEBOA
      c!.fillRect(0, 0, T, T)
      pintar(c!, fondo!, z, x, y)
    }
    return { data: await createImageBitmap(c!.canvas) }
  })

  return { orixe }
}

/** Colour of the haze, where the pictures end. */
export const NEBOA = '#c9d2c8'
