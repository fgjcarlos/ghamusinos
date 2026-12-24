import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Voo } from '@/components/Voo'
import type { Lingua } from '@/lib/ruta'
import { rutas } from '@/lib/rutas'
import { LINGUAS, textos } from '@/lib/textos'

type Props = { params: Promise<{ lang: string; slug: string }> }

export const dynamicParams = false
export const generateStaticParams = () => LINGUAS.flatMap((lang) => rutas.map(({ slug }) => ({ lang, slug })))

async function ler(params: Props['params']) {
  const { lang, slug } = await params
  const ruta = rutas.find((r) => r.slug === slug)
  if (!ruta || !LINGUAS.includes(lang as Lingua)) notFound()
  return { lang: lang as Lingua, ruta }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, ruta } = await ler(params)
  return {
    title: `${ruta.nome[lang]} · ghamusinos`,
    description: textos[lang].descricion,
    alternates: { languages: Object.fromEntries(LINGUAS.map((l) => [l, `/${l}/rutas/${ruta.slug}`])) },
  }
}

export default async function Page({ params }: Props) {
  return <Voo {...await ler(params)} />
}
