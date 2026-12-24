'use client'
import { useEffect, useState } from 'react'
import { num } from '@/lib/formato'
import type { Lingua, Ruta } from '@/lib/ruta'
import type { Tempo as Datos } from '@/lib/tempo'
import { textosTempo } from '@/lib/textos-tempo'

/** 2026-12-24T19:09 to 24/12, 19:09. */
const data = (x: string) => `${Number(x.slice(8, 10))}/${Number(x.slice(5, 7))}, ${x.slice(11, 16)}`
const graos = ([min, max]: [number, number]) => (min === max ? `${min} °C` : `${min} a ${max} °C`).replaceAll('-', '−')

export function Tempo({ lang, slug, concello, alto }: { lang: Lingua; slug: string; concello: Ruta['concello']; alto: number }) {
  const t = textosTempo[lang]
  const [tempo, poñer] = useState<Datos>()
  useEffect(() => {
    const corte = new AbortController()
    fetch(`/tempo/${slug}`, { signal: AbortSignal.any([corte.signal, AbortSignal.timeout(12_000)]) })
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({}))
      .then((x) => { if (!corte.signal.aborted) poñer(x) })
    return () => corte.abort()
  }, [slug])
  const { previsión, avisos } = tempo ?? {}
  return (
    <section className="bloque prevision">
      <h2>{t.titulo}</h2>
      <div aria-live="polite" aria-busy={!tempo}>
        {!tempo && <p>{t.lendo}</p>}
        {avisos?.lista.map((a) => (
          <p key={a.tipo.gl + a.de + a.nivel} className={`alerta nivel${a.nivel}`}><b>{t.niveis[a.nivel]}: {a.tipo[lang].toLowerCase()}.</b> {t.desde(data(a.de), data(a.ata))}</p>
        ))}
        {tempo && !previsión && <p><b>{t.fallo}</b></p>}
        {previsión && (
          <>
            <dl className="mide">
              {previsión.partes.map((p) => (
                <div key={p.dia + p.cando}>
                  <dt>{t.dias[p.dia]} {t.cando[p.cando]}</dt>
                  <dd>
                    <b>{p.ceo[lang]}</b>
                    {[p.choiva !== undefined && t.choiva(p.choiva), !!p.treboada && t.treboada(p.treboada)].filter(Boolean).join(' · ')}
                    <br />{t.saida}: {graos(p.saida)}
                    <br />{t.cume(num(alto))}: {graos(p.cume)}, {t.estimada}
                    <br />{[p.refacho !== undefined && t.refacho(p.refacho), p.solpor && t.solpor(p.solpor)].filter(Boolean).join(' · ')}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="nota">{t.nota(concello.nome)}</p>
          </>
        )}
        {tempo && <p className="nota">{previsión && t.elaborada(data(previsión.elaborada))} {!avisos ? <b>{t.falloAvisos}</b> : avisos.lista.length ? t.consultados(avisos.consultados.slice(11)) : t.senAvisos(avisos.consultados.slice(11), concello.nome)}</p>}
      </div>
      <p className="fontes">
        <a href={`https://www.aemet.es/${lang}/eltiempo/prediccion/municipios/${concello.nome.toLowerCase()}-id${concello.id}`}>{t.ver}</a>
        <a href="https://www.meteogalicia.gal/web/predicion/avisos/0">{t.verAvisos}</a>
      </p>
    </section>
  )
}
