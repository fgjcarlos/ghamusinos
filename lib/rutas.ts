import { notFound } from 'next/navigation'
import fondoPetroglifos from '@/data/rutas/petroglifos/fondo.json'
import planoPetroglifos from '@/data/rutas/petroglifos/plano.json'
import petroglifos from '@/data/rutas/petroglifos/ruta.json'
import proximas from '@/data/rutas/seguintes.json'
import type { Seguinte } from './clasificacion.ts'
import type { Lingua, Ruta } from './ruta.ts'
import { LINGUAS } from './textos.ts'

export const rutas = [{ ...petroglifos, fondo: fondoPetroglifos, plano: planoPetroglifos } as unknown as Ruta]
/** In preparation: they have no page. */
export const seguintes = proximas as Seguinte[]

export type Props = { params: Promise<{ lang: string; slug: string }> }

/** For the pages under rutas/[slug]. */
export const todas = () => LINGUAS.flatMap((lang) => rutas.map(({ slug }) => ({ lang, slug })))

export async function lerRuta(params: Props['params']) {
  const { lang, slug } = await params
  const ruta = rutas.find((r) => r.slug === slug)
  if (!ruta || !LINGUAS.includes(lang as Lingua)) notFound()
  return { lang: lang as Lingua, ruta }
}
