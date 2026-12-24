'use client'
import { useEffect, useState } from 'react'
import { num } from '@/lib/formato'
import { borrar, gardadas, gardar, sePode, vella, type Gardada } from '@/lib/gardar'
import type { Lingua, Texto } from '@/lib/ruta'
import { textosGardar } from '@/lib/textos-gardar'

export const mb = (bytes: number) => num(bytes / 1e6, 1)
export const data = (ms: number) => { const d = new Date(ms); return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}` }

/** `ocupa`: megabytes, to say it before saving. */
export function Gardar({ lang, slug, nome, ocupa }: { lang: Lingua; slug: string; nome: Texto; ocupa: string }) {
  const t = textosGardar[lang]
  const [estado, poñer] = useState<'lendo' | 'non' | 'nada' | 'fallo' | Gardada | number>('lendo')
  useEffect(() => {
    let vivo = true
    void (async () => {
      if (!sePode()) return 'non' as const
      return (await gardadas()).find((x) => x.slug === slug) ?? 'nada' as const
    })().catch(() => 'non' as const).then(async (x) => {
      if (vivo) poñer(x)
      // With coverage, the saved copy keeps up with the website.
      if (typeof x === 'object' && navigator.onLine && await vella(slug, lang)) {
        const nova = await gardar({ slug, nome })
        if (vivo) poñer(nova)
      }
    }).catch(() => {})
    return () => { vivo = false }
  }, [slug, nome, lang])

  const ir = () => {
    poñer(0)
    gardar({ slug, nome }, poñer).then(poñer, () => poñer('fallo'))
  }
  const gardada = typeof estado === 'object' ? estado : undefined
  return (
    <div className="gardar">
      <h3>{t.titulo}</h3>
      <div aria-live="polite">
        {estado === 'non' ? <p>{t.nonSePode}</p> : gardada ? <p><b>{t.gardada(mb(gardada.bytes), data(gardada.cando))}</b> {t.proba}</p> : <p>{t.explica} {t.ocupa(ocupa)}</p>}
        {estado === 'fallo' && <p><b>{t.fallo}</b></p>}
      </div>
      {estado !== 'non' && !gardada && (
        <button type="button" className="accion" disabled={estado === 'lendo' || typeof estado === 'number'} onClick={ir}>
          {typeof estado === 'number' ? t.gardando(Math.round(estado * 100)) : t.gardar}
        </button>
      )}
      <p className="nota">{t.senVoo}</p>
      {gardada && (
        <p className="ligazons">
          <a href={`/${lang}/gardadas`}>{t.todas}</a>
          <button type="button" onClick={() => void borrar(slug).then(() => poñer('nada'))}>{t.borrar}</button>
        </p>
      )}
    </div>
  )
}
