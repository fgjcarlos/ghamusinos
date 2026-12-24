import type { Metadata } from 'next'
import { Folla } from '@/components/Folla'
import { Forma } from '@/components/Forma'
import { Silueta, escala } from '@/components/Perfil'
import { Rico } from '@/components/Rico'
import { Tempo } from '@/components/Tempo'
import { dureza } from '@/lib/dureza'
import { horas, km, num } from '@/lib/formato'
import { meta } from '@/lib/meta'
import { ASPECTOS, distancia, en } from '@/lib/ruta'
import { lerRuta, todas, type Props } from '@/lib/rutas'
import { textos } from '@/lib/textos'
import { textosFicha } from '@/lib/textos-ficha'

const RITMOS = [5, 6, 7]
const MIDE = ['medio', 'itinerario', 'desprazamento', 'esforzo'] as const

export const dynamicParams = false
export const generateStaticParams = todas

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, ruta } = await lerRuta(params)
  const x = dureza(ruta)
  return meta({
    lang, camiño: `/rutas/${ruta.slug}`, imaxe: ruta.slug,
    title: `${ruta.nome[lang]} · ghamusinos`,
    description: textosFicha[lang].descricion(km(x.fin), num(x.sobe)),
  })
}

export default async function Page({ params }: Props) {
  const { lang, ruta } = await lerRuta(params)
  const t = textosFicha[lang]
  const x = dureza(ruta)
  const y = escala(ruta)
  const niveis = { ...t.niveis, desprazamento: textos[lang].niveis }
  const enKm = (m: number) => num(m / 1000, 1)
  const [lon, lat] = ruta.mostras[0]
  const circular = distancia(ruta.mostras[0], ruta.mostras.at(-1)!) < 200
  const fontes = ruta.puntos.filter((p) => p.tipo === 'auga').map((p) => enKm(p.d))
  const sabido = (a: (typeof ASPECTOS)[number]) => ruta.practico?.[a]?.[lang] ?? (a === 'auga' ? (fontes.length ? t.fontes(fontes.join(' · ')) : t.senFontes) : undefined)
  const senConfirmar = ASPECTOS.filter((a) => !sabido(a))
  const parte = (m: number) => `${(m / x.fin) * 100}%`
  return (
    <Folla lang={lang} camiño={`rutas/${ruta.slug}`}>
      <div className="portada">
        <h1>{ruta.nome[lang]}</h1>
        <p className="entrada">{circular ? t.circular : t.lineal}</p>
        {ruta.provisional && <p className="aviso">{t.provisional}</p>}
        <a className="accion" href={`/${lang}/rutas/${ruta.slug}/voo`}>{t.voar}</a>
        <Forma ruta={ruta} d={0} />
      </div>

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
            {MIDE.map((a) => {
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

      <Tempo lang={lang} slug={ruta.slug} concello={ruta.concello} alto={x.max} />

      <section className="bloque">
        <h2>{t.antes}</h2>
        <dl className="mide">
          <div>
            <dt>{t.seguridade}</dt>
            <dd>{t.seguridadeDetalle} <Rico texto={t.emerxencia} /><br /><a href={`/${lang}/seguridade`}>{t.seguridadeMais}</a></dd>
          </div>
          <div>
            <dt>{t.responsabilidade}</dt>
            <dd>{t.responsabilidadeDetalle}<br /><a href={`/${lang}/legal`}>{t.responsabilidadeMais}</a></dd>
          </div>
          <div>
            <dt>{t.coidado}</dt>
            <dd>{t.coidadoDetalle}<br /><a href={`/${lang}/coidado`}>{t.coidadoMais}</a></dd>
          </div>
          <div>
            <dt>{t.saida}</dt>
            <dd><a href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`}>{t.verSaida}</a></dd>
          </div>
          {ASPECTOS.filter((a) => sabido(a)).map((a) => <div key={a}><dt>{t.practico[a]}</dt><dd>{sabido(a)}</dd></div>)}
          {senConfirmar.length > 0 && (
            <div className="falta">
              <dt>{t.senConfirmar}</dt>
              <dd><b>{senConfirmar.map((a, i) => (i ? t.practico[a].toLowerCase() : t.practico[a])).join(', ')}</b> {t.senConfirmarDetalle}</dd>
            </div>
          )}
        </dl>
      </section>

      <section className="bloque">
        <h2>{t.historia}</h2>
        <div className="historias">
          {ruta.puntos.filter((p) => p.tipo === 'historia').map((p) => (
            <article key={p.id}>
              {p.imaxe && <img src={`/rutas/${ruta.slug}/${p.id}.webp`} alt="" width="784" height="356" loading="lazy" />}
              <h3>{p.nome[lang]} <small>km {enKm(p.d)}</small></h3>
              <p>{p.texto![lang]}</p>
              <p className="nota">{textos[lang].estados[p.estado!]} · <a href={p.fonte!.url}>{p.fonte!.nome}</a></p>
            </article>
          ))}
        </div>
      </section>

      <p className="seguir">
        <a className="accion" href={`/${lang}/rutas/${ruta.slug}/voo`}>{t.voar}</a>
        <a href={`/${lang}/como-medimos`}>{t.metodo}</a>
      </p>
    </Folla>
  )
}
