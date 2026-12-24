import type { Metadata } from 'next'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Voo } from '@/components/Voo'
import { meta } from '@/lib/meta'
import { lerRuta, todas, type Props } from '@/lib/rutas'
import { textos } from '@/lib/textos'

export const dynamicParams = false
export const generateStaticParams = todas

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, ruta } = await lerRuta(params)
  return meta({
    lang, camiño: `/rutas/${ruta.slug}/voo`, imaxe: ruta.slug,
    title: `${ruta.nome[lang]}: ${textos[lang].voo} · ghamusinos`,
    description: textos[lang].descricion,
  })
}

export default async function Page({ params }: Props) {
  return <Voo {...await lerRuta(params)} />
}
