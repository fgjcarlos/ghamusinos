import { statSync } from 'node:fs'
import { join } from 'node:path'
import type { Metadata } from 'next'
import { Folla } from '@/components/Folla'
import { Forma } from '@/components/Forma'
import { Gardar } from '@/components/Gardar'
import { Silueta, escala } from '@/components/Perfil'
import { Plano } from '@/components/Plano'
import { Rico } from '@/components/Rico'
import { Etiquetas } from '@/components/Ruta'
import { Tempo } from '@/components/Tempo'
import { eCircular } from '@/lib/clasificacion'
import { FORMATOS, descargable, type Formato } from '@/lib/descargas'
import { dureza } from '@/lib/dureza'
import { horas, km, num } from '@/lib/formato'
import { meta } from '@/lib/meta'
import { sitio } from '@/lib/plano'
import { ASPECTOS, PASO, en } from '@/lib/ruta'
import { lerRuta, todas, type Props } from '@/lib/rutas'
import { textos } from '@/lib/textos'
import { textosFicha } from '@/lib/textos-ficha'
import { textosDescargas } from '@/lib/textos-descargas'
import { textosGardar } from '@/lib/textos-gardar'

const RITMOS = [5, 6, 7]
/** Bytes that a saved route takes besides its pictures: pages, code and typeface. */
const BASE = 1.0e6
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
  const circular = eCircular(ruta)
  const fontes = ruta.puntos.filter((p) => p.tipo === 'auga').map((p) => enKm(p.d))
  const sabido = (a: (typeof ASPECTOS)[number]) => ruta.practico?.[a]?.[lang] ?? (a === 'auga' ? (fontes.length ? t.fontes(fontes.join(' · ')) : t.senFontes) : undefined)
  const senConfirmar = ASPECTOS.filter((a) => !sabido(a))
  const [tg, td] = [textosGardar[lang], textosDescargas[lang]]
  const { ancho, alto } = ruta.plano
  const [liña, historias] = [ruta.mostras.map(([a, b]) => sitio(ruta.plano, a, b)), ruta.puntos.filter((p) => p.tipo === 'historia')]
  const en100 = ([a, b]: readonly [number, number]) => ({ left: `${((a / ancho) * 100).toFixed(2)}%`, top: `${((b / alto) * 100).toFixed(2)}%` })
  const kms = Array.from({ length: Math.floor(x.fin / 1000) }, (_, i) => i + 1)
  const imaxes = ['plano', ...historias.filter((p) => p.imaxe).map((p) => p.id)]
  const ocupa = imaxes.reduce((n, i) => n + statSync(join(process.cwd(), 'public', 'rutas', ruta.slug, `${i}.webp`)).size, BASE)
  const parte = (m: number) => `${(m / x.fin) * 100}%`
  return (
    <Folla lang={lang} camiño={`rutas/${ruta.slug}`}>
      <div className="portada">
        <h1>{ruta.nome[lang]}</h1>
        <p className="entrada">{circular ? t.circular : t.lineal}</p>
        <Etiquetas lang={lang} temas={ruta.temas} para={ruta.para} />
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

      <section className="bloque mapa-ficha">
        <h2>{tg.mapa}</h2>
        <div>
          <Plano lang={lang} nome={ruta.nome[lang]} ancho={ancho} alto={alto} saida={[liña[0][0] / ancho, liña[0][1] / alto]}>
            <img src={`/rutas/${ruta.slug}/plano.webp`} alt="" width={ancho} height={alto} loading="lazy" draggable={false} />
            <svg viewBox={`0 0 ${ancho} ${alto}`} aria-hidden>
              {['bordo', 'camiño'].map((c) => <polyline key={c} className={c} points={liña.filter((_, i) => i % 2 === 0 || i === liña.length - 1).map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ')} />)}
            </svg>
            {kms.map((k) => <b key={k} className={k % 5 ? 'km-mapa menor' : 'km-mapa'} style={en100(liña[(k * 1000) / PASO])}><span className="oculto">{tg.km(k)}</span><i aria-hidden>{k}</i></b>)}
            {ruta.puntos.map((p) => (
              <b key={p.id} className={`punto ${p.tipo}`} style={en100(sitio(ruta.plano, p.lon, p.lat))}>{p.tipo === 'historia' ? <span>{p.nome[lang]}</span> : <span className="oculto">{tg.auga}</span>}</b>
            ))}
            <b className="punto saida" style={en100(liña[0])}><span>{tg.saida}</span></b>
            {!circular && <b className="punto saida" style={en100(liña.at(-1)!)}><span>{tg.meta}</span></b>}
          </Plano>
          <div>
            {ruta.provisional && <p className="nota"><b>{tg.provisional}</b></p>}
            <p className="nota">{tg.orixe} <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> <a href="https://www.ign.es">ign.es</a></p>
            <Gardar lang={lang} slug={ruta.slug} nome={ruta.nome} ocupa={num(ocupa / 1e6)} />
            <div className="gardar">
              <h3>{td.titulo}</h3>
              <p>{descargable(ruta) ? td.explica : td.aindaNon}</p>
              {descargable(ruta) && (
                <>
                  <ul className="formatos">
                    {(Object.keys(FORMATOS) as Formato[]).map((f) => <li key={f}><a href={`/${lang}/rutas/${ruta.slug}/descarga/${ruta.slug}.${f}`}><b>{f === 'geojson' ? 'GeoJSON' : f.toUpperCase()}</b> {td.para[f]}</a></li>)}
                  </ul>
                  <p className="nota"><Rico texto={td.condicions(`/${lang}/legal`)} /></p>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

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
          {historias.map((p) => (
            <article key={p.id}>
              {p.imaxe && <img src={`/rutas/${ruta.slug}/${p.id}.webp`} alt="" width="784" height="356" loading="lazy" />}
              <h3>{p.nome[lang]} <small>km {enKm(p.d)}</small></h3>
              <p>{p.texto![lang]}</p>
              <p className="nota">{textos[lang].estados[p.estado!]} · <a href={p.fonte!.url}>{p.fonte!.nome}</a></p>
            </article>
          ))}
        </div>
      </section>

      {ruta.arredor && (
        <section className="bloque">
          <h2>{t.arredor}</h2>
          <p className="nota">{t.arredorNota}</p>
          <div className="historias">
            {ruta.arredor.map((r) => (
              <article key={r.id}>
                <h3>{r.nome[lang]}</h3>
                <p>{r.texto[lang]}</p>
                <p className="nota">{textos[lang].estados[r.estado]} · <a href={r.fonte.url}>{r.fonte.nome}</a></p>
              </article>
            ))}
          </div>
        </section>
      )}

      <p className="seguir">
        <a className="accion" href={`/${lang}/rutas/${ruta.slug}/voo`}>{t.voar}</a>
        <a href={`/${lang}/como-medimos`}>{t.metodo}</a>
      </p>
    </Folla>
  )
}
