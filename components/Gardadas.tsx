'use client'
import { useEffect, useState } from 'react'
import { data, mb } from './Gardar'
import { borrar, gardadas, type Gardada } from '@/lib/gardar'
import type { Lingua } from '@/lib/ruta'
import { textosGardar } from '@/lib/textos-gardar'

/** What is saved on this device, and how much room it takes. */
export function Gardadas({ lang }: { lang: Lingua }) {
  const t = textosGardar[lang]
  const [lista, poñer] = useState<Gardada[]>()
  const [sen, poñerSen] = useState(false)
  const ler = () => gardadas().catch(() => []).then(poñer)
  useEffect(() => {
    // The worker sends here whoever asks for a page that is not saved.
    poñerSen(location.search === '?sen-conexion')
    void ler()
  }, [])
  return (
    <div aria-live="polite">
      {sen && <p className="alerta">{t.senConexion}</p>}
      {!lista ? <p>{t.lendo}</p> : !lista.length ? <p>{sen ? t.ningunhaSen : t.ningunha}</p> : (
        <>
          <ul className="gardadas">
            {lista.map((r) => (
              <li key={r.slug}>
                <h2><a href={`/${lang}/rutas/${r.slug}`}>{r.nome[lang]}</a></h2>
                <p>{t.gardada(mb(r.bytes), data(r.cando))}</p>
                <button type="button" aria-label={t.borrarDe(r.nome[lang])} onClick={() => void borrar(r.slug).then(ler)}>{t.borrar}</button>
              </li>
            ))}
          </ul>
          <p className="nota">{t.total(lista.length, mb(lista.reduce((n, r) => n + r.bytes, 0)))}</p>
        </>
      )}
      {!sen && <p className="seguir"><a className="accion" href={`/${lang}`}>{t.verRutas}</a></p>}
    </div>
  )
}
