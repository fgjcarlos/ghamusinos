import type { Metadata } from 'next'
import type { Lingua } from './ruta.ts'
import { LINGUAS } from './textos.ts'

/** Public address. Search engines and shared links need it whole, whatever host serves the page. */
export const SITIO = process.env.SITE_URL ?? 'https://ghamusinos.es'

/** The same page in each language. `camiño` is its address after the language. */
export const linguas = (camiño: string) => ({
  ...Object.fromEntries(LINGUAS.map((l) => [l, `${SITIO}/${l}${camiño}`])),
  'x-default': `${SITIO}/gl${camiño}`,
})

/** What search engines and shared links show. `imaxe` is a route or `inicio`: see app/[lang]/compartir. */
export function meta({ lang, camiño, title, description, imaxe = 'inicio' }: { lang: Lingua; camiño: string; title: string; description: string; imaxe?: string }): Metadata {
  const url = `${SITIO}/${lang}${camiño}`
  return {
    title,
    description,
    alternates: { canonical: url, languages: linguas(camiño) },
    openGraph: {
      type: 'website', siteName: 'ghamusinos', url, title, description, locale: `${lang}_ES`,
      images: [{ url: `${SITIO}/${lang}/compartir/${imaxe}.jpg`, width: 1200, height: 630 }],
    },
    twitter: { card: 'summary_large_image' },
  }
}
