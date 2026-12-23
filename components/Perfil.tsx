import { memo } from 'react'
import { PASO, en, lonxitude, type Ruta } from '@/lib/ruta'

type Props = { ruta: Ruta; d: number; etiqueta: string; valor: string; onMover: (d: number) => void }

const ALTO = 100

const Silueta = memo(function Silueta({ ruta }: { ruta: Ruta }) {
  const alts = ruta.mostras.map((m) => m[2])
  const [min, max] = [Math.min(...alts), Math.max(...alts)]
  const fin = lonxitude(ruta)
  const liña = alts.map((a, i) => `${i * PASO},${(ALTO - 4 - ((a - min) / (max - min)) * (ALTO - 12)).toFixed(1)}`)
  return (
    <>
      <polygon points={`0,${ALTO} ${liña.join(' ')} ${fin},${ALTO}`} />
      <polyline points={liña.join(' ')} vectorEffect="non-scaling-stroke" />
    </>
  )
})

const Tramos = memo(function Tramos({ ruta }: { ruta: Ruta }) {
  return (
    <div className="tramos" aria-hidden>
      {ruta.tramos.map(({ ata, tipo }, i) => (
        <i key={ata} className={tipo} style={{ flexGrow: ata - (ruta.tramos[i - 1]?.ata ?? 0) }} />
      ))}
    </div>
  )
})

export function Perfil({ ruta, d, etiqueta, valor, onMover }: Props) {
  const fin = lonxitude(ruta)
  const pct = (x: number) => `${(x / fin) * 100}%`
  const alts = ruta.mostras.map((m) => m[2])
  const [min, max] = [Math.min(...alts), Math.max(...alts)]
  const y = ALTO - 4 - ((en(ruta.mostras, d)[2] - min) / (max - min)) * (ALTO - 12)
  return (
    <div className="perfil">
      <div className="grafica">
        <svg viewBox={`0 0 ${fin} ${ALTO}`} preserveAspectRatio="none" aria-hidden>
          <Silueta ruta={ruta} />
        </svg>
        <svg className="feito" viewBox={`0 0 ${fin} ${ALTO}`} preserveAspectRatio="none" aria-hidden style={{ clipPath: `inset(0 ${100 - (d / fin) * 100}% 0 0)` }}>
          <Silueta ruta={ruta} />
        </svg>
        {ruta.puntos.filter((p) => p.tipo === 'historia').map((p) => (
          <i key={p.id} className="marca" style={{ left: pct(p.d) }} />
        ))}
        <i className="cursor" style={{ left: pct(d), top: `${y}%` }} />
        <input type="range" min={0} max={fin} step={PASO} value={Math.round(d / PASO) * PASO} aria-label={etiqueta} aria-valuetext={valor} onChange={(e) => onMover(Number(e.target.value))} />
      </div>
      <Tramos ruta={ruta} />
    </div>
  )
}
