import type { Metadata, Viewport } from 'next'
import { notFound } from 'next/navigation'
import '../inicio.css'
import { Animar } from '@/components/Animar'
import { Cartaz, Peche } from '@/components/Cartaz'
import { Paseo } from '@/components/Paseo'
import { Pe } from '@/components/Pe'
import { Seguintes, TarxetaRuta } from '@/components/Ruta'
import { resumir } from '@/lib/clasificacion'
import { km, num } from '@/lib/formato'
import { meta } from '@/lib/meta'
import { PASO, TEMAS, lonxitude, type Lingua, type Ruta } from '@/lib/ruta'
import { rutas, seguintes } from '@/lib/rutas'
import { LINGUAS, textos } from '@/lib/textos'
import { textosInicio } from '@/lib/textos-inicio'
import { textosRutas } from '@/lib/textos-rutas'

type Props = { params: Promise<{ lang: string }> }

export const dynamicParams = false
export const generateStaticParams = () => LINGUAS.map((lang) => ({ lang }))
export const viewport: Viewport = { themeColor: '#97c1c5' }

async function ler(params: Props['params']) {
  const lang = (await params).lang as Lingua
  if (!LINGUAS.includes(lang)) notFound()
  return { lang, t: textosInicio[lang] }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await ler(params)
  return meta({ lang, camiño: '', title: t.titulo, description: t.descricion })
}

function Boton({ href, children }: { href: string; children: string }) {
  return (
    <a className="boton" href={href}>
      {children}
      <i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square" aria-hidden><path d="M4 12h15M13 6l6 6-6 6" /></svg></i>
    </a>
  )
}

function Sitio({ ruta, id, lang }: { ruta: Ruta; id: string; lang: Lingua }) {
  const p = ruta.puntos.find((p) => p.id === id)!
  return (
    <article className="conto">
      <h2>{p.nome[lang]}.</h2>
      <p>{p.texto![lang]}</p>
      <p className="fonte">{textos[lang].estados[p.estado!]} · <a href={p.fonte!.url}>{p.fonte!.nome}</a></p>
    </article>
  )
}

export default async function Page({ params }: Props) {
  const { lang, t } = await ler(params)
  const tr = textosRutas[lang]
  const temas = TEMAS.filter((x) => [...rutas, ...seguintes].some((r) => r.temas.includes(x)))
  // The drawn walk is of this route: see data/portada.
  const ruta = rutas[0]
  const fin = lonxitude(ruta)
  const cume = ruta.mostras.reduce((a, m, i) => (m[2] > ruta.mostras[a][2] ? i : a), 0)
  const [ti, cumeTexto] = [t.ti(ruta.nome[lang]), t.cume(num(ruta.mostras[cume][2]), km(fin - cume * PASO), num(ruta.mostras.at(-1)![3] - ruta.mostras[cume][3]))]
  return (
    <div className="inicio">
      <Animar />
      <header className="barra">
        <a className="marca" href={`/${lang}`}>
          <img className="de-dia" src="/marca/simbolo.svg" alt="" width="38" height="38" />
          <img className="de-noite" src="/marca/simbolo-escuro.svg" alt="" width="38" height="38" />
          ghamusinos
        </a>
        <a className="a-rutas" href={`/${lang}/rutas`}>{tr.titulo}</a>
        <nav aria-label={textos[lang].idioma}>
          {LINGUAS.map((l) => <a key={l} href={`/${l}`} lang={l} hrefLang={l} aria-label={l === 'gl' ? 'Galego' : 'Castellano'} aria-current={l === lang ? 'page' : undefined}>{l.toUpperCase()}</a>)}
        </nav>
      </header>
      <main>
        <section className="cartaz">
          <Cartaz descricion={t.cartaz} />
          <div className="titular">
            <h1>{t.titular.map((l, i) => <span key={l}>{i > 0 && ' '}{l}</span>)}</h1>
            <p>{t.entrada}</p>
            <div className="accions"><Boton href="#rutas">{t.rutas[0]}</Boton><a className="ligazon" href="#paseo">{t.camiñala}</a></div>
          </div>
        </section>

        <section className="todas" id="rutas" data-barra="papel">
          <div className="texto"><h2>{t.rutas[1]}</h2><p>{t.rutas[2]}</p></div>
          <nav className="temas" aria-label={tr.filtros.tema}>{temas.map((x) => <a key={x} href={`/${lang}/rutas?tema=${x}`}>{tr.temas[x]}</a>)}</nav>
          {rutas.map((r) => <TarxetaRuta key={r.slug} lang={lang} ruta={resumir(r)} />)}
          <h3 className="logo">{tr.preparacion}</h3>
          <Seguintes lang={lang} seguintes={seguintes} />
          <p><a className="ligazon" href={`/${lang}/rutas`}>{t.filtrar}</a></p>
          <p className="aviso">{textos[lang].porTuaConta}</p>
        </section>

        <Paseo lang={lang} tramos={ruta.tramos} etiqueta={t.paseo}>
          <article className="conto"><h2>{ti[0]}</h2><p>{ti[1]}</p></article>
          <Sitio ruta={ruta} id="virxe-da-rocha" lang={lang} />
          <article className="conto"><h2>{cumeTexto[0]}</h2><p>{cumeTexto[1]}</p></article>
          <Sitio ruta={ruta} id="outeiro-dos-lameiros" lang={lang} />
          <Sitio ruta={ruta} id="santisima-trindade" lang={lang} />
        </Paseo>

        <section className="real" data-barra="noite">
          <div className="texto"><h2>{t.real[0]}</h2><p>{t.real[1]}</p></div>
          <a className="fiestra" href={`/${lang}/rutas/${ruta.slug}/voo`} aria-label={`${textos[lang].voar}: ${ruta.nome[lang]}`}>
            <img src="/portada/voo.webp" width="2000" height="1125" alt="" loading="lazy" />
            <span className="play"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M6 3.8c0-1 1.1-1.6 2-1.1l12 7.2c.9.5.9 1.7 0 2.2L8 19.3c-.9.5-2-.1-2-1.1Z" /></svg></span>
            <span className="lenda"><b>{ruta.nome[lang]}</b><span>{t.foto}</span></span>
          </a>
        </section>

        <section className="peche" data-barra="noite">
          <Peche descricion={t.pecheDebuxo} />
          <div className="contido"><h2>{t.peche[0]}</h2><p>{t.peche[1]}</p><Boton href={`/${lang}/rutas`}>{t.rutas[0]}</Boton></div>
        </section>
      </main>
      <Pe lang={lang}><p>{t.vistos}</p></Pe>
    </div>
  )
}
