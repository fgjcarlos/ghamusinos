import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Folla } from '@/components/Folla'
import type { Lingua } from '@/lib/ruta'
import { rutas } from '@/lib/rutas'
import { LINGUAS, textos } from '@/lib/textos'
import { textosFicha } from '@/lib/textos-ficha'

type Props = { params: Promise<{ lang: string }> }

export const dynamicParams = false
export const generateStaticParams = () => LINGUAS.map((lang) => ({ lang }))

async function ler(params: Props['params']) {
  const lang = (await params).lang as Lingua
  if (!LINGUAS.includes(lang)) notFound()
  return { lang, t: textosFicha[lang] }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await ler(params)
  return {
    title: `${t.metodo} · ghamusinos`,
    description: t.metodoDescricion,
    alternates: { languages: Object.fromEntries(LINGUAS.map((l) => [l, `/${l}/como-medimos`])) },
  }
}

export default async function Page({ params }: Props) {
  const { lang, t } = await ler(params)
  return (
    <Folla lang={lang} camiño="como-medimos">
      <h1>{t.metodo}</h1>
      <p className="entrada">{t.metodoEntrada}</p>
      <div className="metodo">
        {t.seccions.map(([titulo, paragrafos]) => (
          <section key={titulo}>
            <h2>{titulo}</h2>
            <div>{paragrafos.map((p) => <p key={p}>{p}</p>)}</div>
          </section>
        ))}
      </div>
      <p className="seguir">
        {rutas.map((r) => <a key={r.slug} href={`/${lang}/rutas/${r.slug}`}>{textos[lang].ficha}: {r.nome[lang]}</a>)}
      </p>
    </Folla>
  )
}
