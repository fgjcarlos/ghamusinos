import type { ReactNode } from 'react'
import type { Lingua } from '@/lib/ruta'
import { textos } from '@/lib/textos'
import { textosRutas } from '@/lib/textos-rutas'
import { PAXINAS, textosAvisos } from '@/lib/textos-avisos'

/** Links to the notices and the credits of the map data. */
export function Pe({ lang, children }: { lang: Lingua; children?: ReactNode }) {
  return (
    <footer>
      <nav aria-label={textos[lang].avisos}><a href={`/${lang}/rutas`}>{textosRutas[lang].titulo}</a>{PAXINAS.map((p) => <a key={p} href={`/${lang}/${p}`}>{textosAvisos[lang][p].titulo}</a>)}</nav>
      {children}
      <p>{textos[lang].creditos}</p>
    </footer>
  )
}
