import type { Metadata } from 'next'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Voo } from '@/components/Voo'
import { lerRuta, todas, type Props } from '@/lib/rutas'
import { LINGUAS, textos } from '@/lib/textos'

export const dynamicParams = false
export const generateStaticParams = todas

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, ruta } = await lerRuta(params)
  return {
    title: `${ruta.nome[lang]}: ${textos[lang].voo} · ghamusinos`,
    description: textos[lang].descricion,
    alternates: { languages: Object.fromEntries(LINGUAS.map((l) => [l, `/${l}/rutas/${ruta.slug}/voo`])) },
  }
}

export default async function Page({ params }: Props) {
  return <Voo {...await lerRuta(params)} />
}
