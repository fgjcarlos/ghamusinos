'use client'

import { useMemo, useState } from 'react'
import { Perfil } from './Perfil'
import { horas, km, num } from '@/lib/formato'
import { PASO, TIPOS, estado, lonxitude, metrosEquivalentes, minutosAndando, type Lingua, type Modo, type Ruta } from '@/lib/ruta'
import { textos } from '@/lib/textos'
import { textosFicha } from '@/lib/textos-ficha'
import { textosInicio } from '@/lib/textos-inicio'

/** The figures of a route for whoever walks or runs it. `cume`: where it starts to be read. */
export function Contas({ ruta, lang, cume }: { ruta: Ruta; lang: Lingua; cume: number }) {
  const t = textos[lang]
  const fin = lonxitude(ruta)
  const [d, setD] = useState(cume)
  const [modo, setModo] = useState<Modo>('andar')
  const [ritmo, setRitmo] = useState(6)
  const equivalentes = useMemo(() => metrosEquivalentes(ruta.mostras, ruta.tramos), [ruta])
  const minutos = (x: number) => {
    const i = Math.round(x / PASO)
    return modo === 'andar' ? minutosAndando(x, ruta.mostras[i][3], ruta.mostras[i][4]) : (equivalentes[i] / 1000) * ritmo
  }
  const s = estado(ruta, d)
  const total = Math.round(minutos(fin))
  const lectura = `${num(s.altitude)} m · ${t.tramos[s.tramo]} · ${horas(minutos(d))}`
  return (
    <>
      <div className="cabeza">
        <h2>{textosInicio[lang].contas}</h2>
        <div className="modos">
          <fieldset className="par">
            <legend className="oculto">{t.modo}</legend>
            {(['andar', 'correr'] as const).map((m) => (
              <label key={m}>
                <input type="radio" name="modo" checked={modo === m} onChange={() => setModo(m)} />
                {t[m]}
              </label>
            ))}
          </fieldset>
          <label className="ritmo" hidden={modo === 'andar'}>
            <span className="oculto">{t.ritmo}</span>
            <output>{Math.floor(ritmo)}:{String((ritmo % 1) * 60).padStart(2, '0')} min/km</output>
            <input type="range" min={3.5} max={9} step={0.25} value={ritmo} onChange={(e) => setRitmo(Number(e.target.value))} />
          </label>
        </div>
      </div>
      <dl className="totais">
        <div className="maior"><dt>{textosInicio[lang].tempo}</dt><dd>{Math.floor(total / 60)}<small>h</small> {String(total % 60).padStart(2, '0')}<small>min</small></dd></div>
        <div><dt>{textosFicha[lang].distancia}</dt><dd>{num(fin / 1000, 1)}<small>km</small></dd></div>
        <div><dt>{textosFicha[lang].subida}</dt><dd>{num(ruta.mostras.at(-1)![3])}<small>m</small></dd></div>
      </dl>
      <p className="lectura" aria-hidden><b>km {num(d / 1000, 1)}</b> {lectura}</p>
      <Perfil ruta={ruta} lang={lang} d={d} etiqueta={t.perfil} valor={`${km(d)}, ${lectura}`} onMover={setD} onIr={setD} />
      <ul className="tipos">{TIPOS.filter((x) => ruta.tramos.some((y) => y.tipo === x)).map((x) => <li key={x}><i className={x} />{t.tramos[x]}</li>)}</ul>
    </>
  )
}
