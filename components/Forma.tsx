import { memo, useMemo } from 'react'
import { en, type Ruta } from '@/lib/ruta'

const [ANCHO, ALTO, MARXE] = [92, 116, 6]

const Liña = memo(function Liña({ puntos }: { puntos: string }) {
  return <polyline points={puntos} />
})

/** The route seen from above, with the current place on it. */
export function Forma({ ruta, d }: { ruta: Ruta; d: number }) {
  const { x, y, puntos } = useMemo(() => {
    const k = Math.cos((ruta.mostras[0][1] * Math.PI) / 180)
    const [xs, ys] = [ruta.mostras.map((m) => m[0] * k), ruta.mostras.map((m) => -m[1])]
    const [x0, y0] = [Math.min(...xs), Math.min(...ys)]
    const esc = Math.min((ANCHO - 2 * MARXE) / (Math.max(...xs) - x0), (ALTO - 2 * MARXE) / (Math.max(...ys) - y0))
    const x = (lon: number) => MARXE + (lon * k - x0) * esc
    const y = (lat: number) => MARXE + (-lat - y0) * esc
    return { x, y, puntos: ruta.mostras.filter((_, i) => i % 3 === 0).map((m) => `${x(m[0]).toFixed(1)},${y(m[1]).toFixed(1)}`).join(' ') }
  }, [ruta])
  const [lon, lat] = en(ruta.mostras, d)
  return (
    <svg className="forma" viewBox={`0 0 ${ANCHO} ${ALTO}`} aria-hidden>
      <Liña puntos={puntos} />
      <circle cx={x(lon)} cy={y(lat)} r="5.5" />
    </svg>
  )
}
