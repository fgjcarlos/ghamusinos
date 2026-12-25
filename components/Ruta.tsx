import type { Resumo, Seguinte } from '@/lib/clasificacion'
import { horas, km, num } from '@/lib/formato'
import type { Lingua, Para, Tema } from '@/lib/ruta'
import { textos } from '@/lib/textos'
import { textosFicha } from '@/lib/textos-ficha'
import { textosRutas } from '@/lib/textos-rutas'

/** What a route is about. Each tag leads to the routes that share it. */
export function Etiquetas({ lang, temas, para = [], circular }: { lang: Lingua; temas: Tema[]; para?: Para[]; circular?: boolean }) {
  const t = textosRutas[lang]
  return (
    <ul className="etiquetas" aria-label={t.etiquetas}>
      {temas.map((x) => <li key={x}><a href={`/${lang}/rutas?tema=${x}`}>{t.temas[x]}</a></li>)}
      {para.map((x) => <li key={x}><a href={`/${lang}/rutas?para=${x}`}>{t.para[x]}</a></li>)}
      {circular && <li><span>{t.circular}</span></li>}
    </ul>
  )
}

/** A route in a list: the drawing of its best place, its figures and its tags. */
export function TarxetaRuta({ lang, ruta: r }: { lang: Lingua; ruta: Resumo }) {
  const [t, tf] = [textosRutas[lang], textosFicha[lang]]
  const ficha = `/${lang}/rutas/${r.slug}`
  return (
    <article className="ruta">
      <figure>
        <img src={`/rutas/${r.slug}/${r.destacado.id}.webp`} alt="" width="784" height="356" />
        <figcaption><b>{r.destacado.nome[lang]}</b>, {t.noKm(num(r.destacado.d / 1000, 1))}</figcaption>
      </figure>
      <div>
        <h3><a href={ficha}>{r.nome[lang]}</a></h3>
        <dl>
          <div><dt>{tf.distancia}</dt><dd>{km(r.fin)}</dd></div>
          <div><dt>{tf.subida}</dt><dd>{num(r.sobe)} m</dd></div>
          <div><dt>{t.andando}</dt><dd>{horas(r.andando)}</dd></div>
        </dl>
        <Etiquetas lang={lang} temas={r.temas} para={r.para} circular={r.circular} />
        {r.provisional && <p className="nota">{tf.provisional}</p>}
        <p className="ir"><a href={ficha}>{t.ficha}</a><a href={`${ficha}/voo`}>{textos[lang].voar}</a></p>
      </div>
    </article>
  )
}

/** Routes without a track yet. */
export function Seguintes({ lang, seguintes }: { lang: Lingua; seguintes: Seguinte[] }) {
  return (
    <ul className="seguintes">
      {seguintes.map((s) => <li key={s.id}><h3>{s.nome}</h3><Etiquetas lang={lang} temas={s.temas} /></li>)}
    </ul>
  )
}
