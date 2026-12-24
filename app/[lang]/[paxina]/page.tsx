import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Folla } from '@/components/Folla'
import { Rico } from '@/components/Rico'
import { meta } from '@/lib/meta'
import type { Lingua } from '@/lib/ruta'
import { LINGUAS, textos } from '@/lib/textos'
import { PAXINAS, textosAvisos, type Paxina } from '@/lib/textos-avisos'

type Props = { params: Promise<{ lang: string; paxina: string }> }

export const dynamicParams = false
export const generateStaticParams = () => LINGUAS.flatMap((lang) => PAXINAS.map((paxina) => ({ lang, paxina })))

async function ler(params: Props['params']) {
  const { lang, paxina } = (await params) as { lang: Lingua; paxina: Paxina }
  if (!LINGUAS.includes(lang) || !PAXINAS.includes(paxina)) notFound()
  return { lang, paxina, t: textosAvisos[lang][paxina] }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, paxina, t } = await ler(params)
  return meta({ lang, camiño: `/${paxina}`, title: `${t.titulo} · ghamusinos`, description: t.descricion })
}

export default async function Page({ params }: Props) {
  const { lang, paxina, t } = await ler(params)
  return (
    <Folla lang={lang} camiño={paxina}>
      <h1>{t.titulo}</h1>
      <p className="entrada">{t.entrada}</p>
      {paxina === 'seguridade' && <p className="seguir chamar"><a className="accion" href="tel:112">{textos[lang].chamar}</a></p>}
      <div className="metodo">
        {t.seccions.map(([titulo, partes]) => (
          <section key={titulo}>
            <h2>{titulo}</h2>
            <div>
              {partes.map((p, i) => (Array.isArray(p) ? <ul key={i}>{p.map((l) => <li key={l}><Rico texto={l} /></li>)}</ul> : <p key={i}><Rico texto={p} /></p>))}
            </div>
          </section>
        ))}
      </div>
    </Folla>
  )
}
