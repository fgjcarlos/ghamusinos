'use client'

import { useEffect, useState } from 'react'
import { Seguintes, TarxetaRuta } from './Ruta'
import { FILTROS, NOMES, alternar, escribirEscolla, filtrar, filtrarSeguintes, lerEscolla, type Escolla, type Filtro, type Resumo, type Seguinte } from '@/lib/clasificacion'
import type { Lingua } from '@/lib/ruta'
import { textosRutas } from '@/lib/textos-rutas'

/** Every route and its filters. The choice lives in the address, so that it can be shared. Without scripts, all of them show. */
export function Listado({ lang, rutas, seguintes }: { lang: Lingua; rutas: Resumo[]; seguintes: Seguinte[] }) {
  const t = textosRutas[lang]
  const nomes: Record<Filtro, Record<string, string>> = { tema: t.temas, para: t.para, distancia: t.distancia, subida: t.subida, esforzo: t.esforzo }
  const [escolla, setEscolla] = useState<Escolla>({})
  // Only on a phone: there the filters after the first would hide the routes.
  const [aberto, setAberto] = useState(false)
  useEffect(() => {
    const pedida = lerEscolla(location.search)
    setEscolla(pedida)
    setAberto(NOMES.slice(1).some((f) => pedida[f]))
  }, [])
  const cambiar = (nova: Escolla) => {
    setEscolla(nova)
    history.replaceState(null, '', location.pathname + escribirEscolla(nova))
  }
  const [listas, camiño] = [filtrar(rutas, escolla), filtrarSeguintes(seguintes, escolla)]
  const hai = escribirEscolla(escolla) !== ''
  return (
    <>
      <form className={aberto ? 'filtros aberto' : 'filtros'} onSubmit={(e) => e.preventDefault()}>
        {NOMES.map((f) => (
          <fieldset key={f}>
            <legend>{t.filtros[f]}</legend>
            <div>
              {FILTROS[f].map((v) => (
                <label key={v}>
                  <input type="checkbox" checked={escolla[f]?.includes(v) ?? false} onChange={() => cambiar(alternar(escolla, f, v))} />
                  {nomes[f][v]}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <button type="button" className="mais-filtros" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>{t.mais}</button>
      </form>
      <div className="conta">
        <p role="status">{listas.length + camiño.length ? t.conta(listas.length, camiño.length) : t.nada}</p>
        {hai && <button type="button" onClick={() => cambiar({})}>{t.borrar}</button>}
      </div>
      {listas.map((r) => <TarxetaRuta key={r.slug} lang={lang} ruta={r} />)}
      {!listas.length && <p>{camiño.length ? t.soSeguintes : t.nadaDetalle}</p>}
      {camiño.length > 0 && (
        <section className="bloque">
          <h2>{t.preparacion}</h2>
          <p className="nota">{t.preparacionDetalle}</p>
          <Seguintes lang={lang} seguintes={camiño} />
        </section>
      )}
    </>
  )
}
