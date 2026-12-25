import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Folla } from '@/components/Folla'
import { Listado } from '@/components/Listado'
import { resumir } from '@/lib/clasificacion'
import { meta } from '@/lib/meta'
import type { Lingua } from '@/lib/ruta'
import { rutas, seguintes } from '@/lib/rutas'
import { LINGUAS } from '@/lib/textos'
import { textosRutas } from '@/lib/textos-rutas'

type Props = { params: Promise<{ lang: string }> }

export const dynamicParams = false
export const generateStaticParams = () => LINGUAS.map((lang) => ({ lang }))

async function ler(params: Props['params']) {
  const lang = (await params).lang as Lingua
  if (!LINGUAS.includes(lang)) notFound()
  return { lang, t: textosRutas[lang] }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await ler(params)
  return meta({ lang, camiño: '/rutas', title: t.tituloSeo, description: t.descricion })
}

export default async function Page({ params }: Props) {
  const { lang, t } = await ler(params)
  return (
    <Folla lang={lang} camiño="rutas">
      <h1>{t.titulo}</h1>
      <p className="entrada">{t.entrada}</p>
      <Listado lang={lang} rutas={rutas.map(resumir)} seguintes={seguintes} />
      <p className="nota medimos">{t.chan} <a href={`/${lang}/como-medimos`}>{t.medimos}</a></p>
    </Folla>
  )
}
