import { memo } from 'react'
import { PASO, en, lonxitude, type Lingua, type Ruta } from '@/lib/ruta'

type Props = { ruta: Ruta; lang: Lingua; d: number; etiqueta: string; valor: string; onMover: (d: number) => void; onIr: (d: number) => void }

const ALTO = 100

/** Height of the line, in percent from the top, for an altitude. */
export function escala(ruta: Ruta) {
  const alts = ruta.mostras.map((m) => m[2])
  const [min, max] = [Math.min(...alts), Math.max(...alts)]
  return (a: number) => ALTO - 6 - ((a - min) / (max - min)) * (ALTO - 16)
}

export const Silueta = memo(function Silueta({ ruta }: { ruta: Ruta }) {
  const y = escala(ruta)
  return <polygon points={`0,${ALTO} ${ruta.mostras.map((m, i) => `${i * PASO},${y(m[2]).toFixed(1)}`).join(' ')} ${lonxitude(ruta)},${ALTO}`} />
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

export function Perfil({ ruta, lang, d, etiqueta, valor, onMover, onIr }: Props) {
  const fin = lonxitude(ruta)
  const y = escala(ruta)
  const sitio = (x: number) => ({ left: `${(x / fin) * 100}%`, top: `${y(en(ruta.mostras, x)[2])}%` })
  return (
    <div className="perfil">
      <div className="grafica">
        <svg viewBox={`0 0 ${fin} ${ALTO}`} preserveAspectRatio="none" aria-hidden>
          <Silueta ruta={ruta} />
        </svg>
        <svg className="feito" viewBox={`0 0 ${fin} ${ALTO}`} preserveAspectRatio="none" aria-hidden style={{ clipPath: `inset(0 ${100 - (d / fin) * 100}% 0 0)` }}>
          <Silueta ruta={ruta} />
        </svg>
        <input type="range" min={0} max={fin} step={PASO} value={Math.round(d / PASO) * PASO} aria-label={etiqueta} aria-valuetext={valor} onChange={(e) => onMover(Number(e.target.value))} />
        {ruta.puntos.filter((p) => p.tipo === 'historia').map((p) => (
          <button key={p.id} type="button" className="fito" style={sitio(p.d)} title={p.nome[lang]} aria-label={`${p.nome[lang]}, km ${(p.d / 1000).toFixed(1).replace('.', ',')}`} onClick={() => onIr(p.d)} />
        ))}
        <i className="cursor" style={sitio(d)} />
      </div>
      <Tramos ruta={ruta} />
    </div>
  )
}
