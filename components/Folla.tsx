import type { ReactNode } from 'react'
import { Pe } from './Pe'
import type { Lingua } from '@/lib/ruta'
import { LINGUAS, textos } from '@/lib/textos'
import { textosRutas } from '@/lib/textos-rutas'

/** A light page to read. `camiño` is its address after the language. */
export function Folla({ lang, camiño, children }: { lang: Lingua; camiño: string; children: ReactNode }) {
  return (
    <div className="folla">
      <header>
        <a className="marca" href={`/${lang}`}><img src="/marca/simbolo.svg" alt="" width="40" height="40" />ghamusinos</a>
        <a className="a-rutas" href={`/${lang}/rutas`}>{textosRutas[lang].titulo}</a>
        <nav className="par" aria-label={textos[lang].idioma}>
          {LINGUAS.map((l) => (
            <a key={l} href={`/${l}/${camiño}`} lang={l} hrefLang={l} aria-label={l === 'gl' ? 'Galego' : 'Castellano'} aria-current={l === lang ? 'page' : undefined}>
              {l.toUpperCase()}
            </a>
          ))}
        </nav>
      </header>
      <main>{children}</main>
      <Pe lang={lang} />
    </div>
  )
}
