import { FORMATOS, descarga, descargable, type Formato } from '@/lib/descargas'
import type { Lingua } from '@/lib/ruta'
import { rutas } from '@/lib/rutas'
import { LINGUAS } from '@/lib/textos'

// Written during the build. A provisional route has no files, so its addresses answer 404.
export const dynamic = 'force-static'
export const dynamicParams = false
export const generateStaticParams = () => rutas.filter(descargable).flatMap(({ slug }) =>
  LINGUAS.flatMap((lang) => Object.keys(FORMATOS).map((f) => ({ lang, slug, ficheiro: `${slug}.${f}` }))))

export async function GET(_: Request, { params }: { params: Promise<{ lang: string; slug: string; ficheiro: string }> }) {
  const { lang, slug, ficheiro } = await params
  const ruta = rutas.find((r) => r.slug === slug && descargable(r))
  const formato = (Object.keys(FORMATOS) as Formato[]).find((f) => ficheiro === `${slug}.${f}`)
  if (!ruta || !formato || !LINGUAS.includes(lang as Lingua)) return new Response(null, { status: 404 })
  return new Response(descarga(ruta, lang as Lingua, formato), {
    headers: { 'Content-Type': `${FORMATOS[formato]}; charset=utf-8`, 'Content-Disposition': `attachment; filename="${ficheiro}"` },
  })
}
