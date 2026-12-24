import type { Metadata } from 'next'
import { Folla } from '@/components/Folla'
import { Silueta, escala } from '@/components/Perfil'
import { dureza } from '@/lib/dureza'
import { horas, km, num } from '@/lib/formato'
import { en } from '@/lib/ruta'
import { lerRuta, todas, type Props } from '@/lib/rutas'
import { LINGUAS, textos } from '@/lib/textos'
import { textosDureza } from '@/lib/textos-dureza'

const RITMOS = [5, 6, 7]
const ASPECTOS = ['medio', 'itinerario', 'desprazamento', 'esforzo'] as const

export const dynamicParams = false
export const generateStaticParams = todas

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, ruta } = await lerRuta(params)
  const t = textosDureza[lang]
  return {
    title: `${ruta.nome[lang]}: ${t.titulo.toLowerCase()} · ghamusinos`,
    description: t.descricion,
    alternates: { languages: Object.fromEntries(LINGUAS.map((l) => [l, `/${l}/rutas/${ruta.slug}/dureza`])) },
  }
}

export default async function Page({ params }: Props) {
  const { lang, ruta } = await lerRuta(params)
  const t = textosDureza[lang]
  const x = dureza(ruta)
  const y = escala(ruta)
  const niveis = { ...t.niveis, desprazamento: textos[lang].niveis }
  const enKm = (m: number) => num(m / 1000, 1)
  const parte = (m: number) => `${(m / x.fin) * 100}%`
  return (
    <Folla lang={lang} camiño={`rutas/${ruta.slug}/dureza`}>
      <h1>{ruta.nome[lang]} <small>{t.titulo}</small></h1>
      {ruta.provisional && <p className="entrada">{t.provisional}</p>}

      <dl className="cifras">
        <div><dt>{t.distancia}</dt><dd>{km(x.fin)}</dd></div>
        <div><dt>{t.subida}</dt><dd>{num(x.sobe)} m</dd></div>
        <div><dt>{t.baixada}</dt><dd>{num(x.baixa)} m</dd></div>
        <div><dt>{t.cume}</dt><dd>{num(x.max)} m</dd></div>
      </dl>

      <figure className="monte">
        <div role="img" aria-label={t.perfil}>
          <svg viewBox={`0 0 ${x.fin} 100`} preserveAspectRatio="none"><Silueta ruta={ruta} /></svg>
          {x.subidas.map((s) => (
            <svg key={s.de} className="dura" viewBox={`0 0 ${x.fin} 100`} preserveAspectRatio="none" style={{ clipPath: `inset(0 ${100 - (s.a / x.fin) * 100}% 0 ${parte(s.de)})` }}><Silueta ruta={ruta} /></svg>
          ))}
          {x.subidas.map((s, i) => <b key={s.de} style={{ left: parte((s.de + s.a) / 2), top: `${y(en(ruta.mostras, (s.de + s.a) / 2)[2])}%` }}>{i + 1}</b>)}
          {x.saidas.map((s) => <i key={s.de} style={{ left: parte(s.de), width: parte(s.a - s.de) }} />)}
        </div>
        <figcaption>{t.lenda}</figcaption>
      </figure>

      <div className="duas">
        <section>
          <h2>{t.andando}</h2>
          <p className="grande">{horas(x.andando)} <small>{t.marcha}</small></p>
          <dl className="mide">
            {ASPECTOS.map((a) => {
              const n = x.mide[a]
              return (
                <div key={a} className={n ? undefined : 'falta'}>
                  <dt>{t.mide[a]}</dt>
                  <dd><b>{n ? `${n} ${t.de5}` : t.senAvaliar}</b> {n ? niveis[a][n] : a !== 'esforzo' && t.pendentes[a]}</dd>
                </div>
              )
            })}
          </dl>
        </section>
        <section>
          <h2>{t.correndo}</h2>
          <p className="grande">{num(x.kmEsforzo, 1)} <small>{t.kmEsforzo}</small></p>
          <p className="grande">{num(x.corrible * 100)} % <small>{t.corrible}</small></p>
          {x.avaliado < 0.99 && <p className="nota">{t.corribleParcial}</p>}
          <table>
            <thead><tr><th scope="col">{t.ritmo}</th><th scope="col">{t.tempo}</th></tr></thead>
            <tbody>{RITMOS.map((r) => <tr key={r}><th scope="row">{r}:00 min/km</th><td>{horas((x.equivalente / 1000) * r)}</td></tr>)}</tbody>
          </table>
          <p className="nota">{t.senContrastar}</p>
        </section>
        <section>
          <h2>{t.subidas}</h2>
          {x.subidas.length ? (
            <ol>{x.subidas.map((s) => <li key={s.de}><b>{t.entre(enKm(s.de), enKm(s.a))}</b> {t.subidaDetalle(num(s.sobe), km(s.a - s.de), num(s.media))}</li>)}</ol>
          ) : <p>{t.senSubidas}</p>}
        </section>
        <section>
          <h2>{t.saidas}</h2>
          {x.saidas.length ? (
            <>
              <p>{t.saidasDetalle}</p>
              <ul className="saidas">{x.saidas.map((s) => <li key={s.de}>{t.entre(enKm(s.de), enKm(s.a))}</li>)}</ul>
              <p><b>{t.illado(km(x.illado.a - x.illado.de), enKm(x.illado.de), enKm(x.illado.a))}</b></p>
            </>
          ) : <p>{t.senSaidas}</p>}
        </section>
      </div>

      <p className="seguir">
        <a className="accion" href={`/${lang}/rutas/${ruta.slug}`}>{t.voar}</a>
        <a href={`/${lang}/como-medimos`}>{t.metodo}</a>
      </p>
    </Folla>
  )
}
