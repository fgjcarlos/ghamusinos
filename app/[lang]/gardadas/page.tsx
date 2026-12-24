import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Folla } from '@/components/Folla'
import { Gardadas } from '@/components/Gardadas'
import { meta } from '@/lib/meta'
import type { Lingua } from '@/lib/ruta'
import { LINGUAS } from '@/lib/textos'
import { textosGardar } from '@/lib/textos-gardar'

type Props = { params: Promise<{ lang: string }> }

export const dynamicParams = false
export const generateStaticParams = () => LINGUAS.map((lang) => ({ lang }))

async function ler(params: Props['params']) {
  const lang = (await params).lang as Lingua
  if (!LINGUAS.includes(lang)) notFound()
  return { lang, t: textosGardar[lang] }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await ler(params)
  // Different for each device: nothing for a search engine to find.
  return { ...meta({ lang, camiño: '/gardadas', title: `${t.todas} · ghamusinos`, description: t.descricion }), robots: { index: false } }
}

export default async function Page({ params }: Props) {
  const { lang, t } = await ler(params)
  return (
    <Folla lang={lang} camiño="gardadas">
      <h1>{t.todas}</h1>
      <p className="entrada">{t.entrada}</p>
      <Gardadas lang={lang} />
    </Folla>
  )
}
