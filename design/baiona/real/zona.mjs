// Area baked for the realistic map: detailed tiles around the route, coarse ones up to the horizon.
const z = 15, zl = 12
const tx = (lon, z) => ((lon + 180) / 360) * 2 ** z
const ty = (lat, z) => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z
const grella = (o, n, l, s, z) => {
  const r = []
  for (let y = Math.floor(ty(n, z)); y <= Math.floor(ty(s, z)); y++)
    for (let x = Math.floor(tx(o, z)); x <= Math.floor(tx(l, z)); x++) r.push([x, y])
  return r
}
// Tiles with a history point, where the camera comes close: Virxe da Rocha, Outeiro dos Lameiros, Santísima Trindade.
const historia = [[-8.85861, 42.12089], [-8.84008, 42.09706], [-8.84528, 42.11668]]
export const zona = {
  detalle: historia.map(([lon, lat]) => [Math.floor(tx(lon, z)), Math.floor(ty(lat, z))]),
  z, zl, tx, ty,
  preto: grella(-8.878, 42.13, -8.821, 42.0735, z),
  lonxe: grella(-9.02, 42.26, -8.68, 41.98, zl),
}
