import type { MetadataRoute } from 'next'
import { SITIO, linguas } from '@/lib/meta'
import { rutas } from '@/lib/rutas'
import { LINGUAS } from '@/lib/textos'
import { PAXINAS } from '@/lib/textos-avisos'

export default function sitemap(): MetadataRoute.Sitemap {
  const camiños = ['', '/rutas', ...rutas.flatMap(({ slug }) => [`/rutas/${slug}`, `/rutas/${slug}/voo`]), '/como-medimos', ...PAXINAS.map((p) => `/${p}`)]
  return camiños.flatMap((c) => LINGUAS.map((l) => ({ url: `${SITIO}/${l}${c}`, alternates: { languages: linguas(c) } })))
}
