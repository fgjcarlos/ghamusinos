import type { Metadata } from 'next'
import { Archivo } from 'next/font/google'
import './globals.css'

const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'] })

export const metadata: Metadata = { title: 'Por aquí non hai camiño · ghamusinos' }

// Nobody knows which language a wrong address wanted, so it speaks both.
const textos = [
  { lang: 'gl', T: 'h1', titulo: 'Por aquí non hai camiño.', explica: 'Esta páxina non existe ou cambiou de sitio. Iso si: acabas de ver un ghamusino.', volver: 'Volver ao inicio' },
  { lang: 'es', T: 'h2', titulo: 'Por aquí no hay camino.', explica: 'Esta página no existe o cambió de sitio. Eso sí: acabas de ver un ghamusino.', volver: 'Volver al inicio' },
] as const

export default function NonAtopada() {
  return (
    <html lang="gl">
      <body className={archivo.className}>
        <div className="folla perdida">
          <header><a className="marca" href="/gl"><img src="/marca/simbolo.svg" alt="" width="40" height="40" />ghamusinos</a></header>
          <main>
            <i aria-hidden />
            {textos.map(({ lang, T, titulo, explica, volver }) => (
              <section key={lang} lang={lang}>
                <T>{titulo}</T>
                <p>{explica}</p>
                <a className="accion" href={`/${lang}`}>{volver}</a>
              </section>
            ))}
          </main>
        </div>
      </body>
    </html>
  )
}
