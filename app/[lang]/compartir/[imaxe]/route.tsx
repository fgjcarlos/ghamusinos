import { readFile } from 'node:fs/promises'
import { ImageResponse } from 'next/og'
import sharp from 'sharp'
import { dureza } from '@/lib/dureza'
import { km, num } from '@/lib/formato'
import type { Lingua } from '@/lib/ruta'
import { rutas } from '@/lib/rutas'
import { LINGUAS } from '@/lib/textos'
import { textosFicha } from '@/lib/textos-ficha'
import { textosInicio } from '@/lib/textos-inicio'

// The picture of a shared link, one per route and language, painted during the build.
export const dynamic = 'force-static'
export const dynamicParams = false
export const generateStaticParams = () => LINGUAS.flatMap((lang) => ['inicio', ...rutas.map((r) => r.slug)].map((n) => ({ lang, imaxe: `${n}.jpg` })))

// It only runs during the build: without the comment the whole project would go into the server.
const ler = (f: string) => readFile(/*turbopackIgnore: true*/ `${process.cwd()}/${f}`)

export async function GET(_: Request, { params }: { params: Promise<{ lang: string; imaxe: string }> }) {
  const { lang, imaxe } = (await params) as { lang: Lingua; imaxe: string }
  const ruta = rutas.find((r) => `${r.slug}.jpg` === imaxe)
  const x = ruta && dureza(ruta)
  const titulo = ruta ? ruta.nome[lang] : textosInicio[lang].titular.join(' ')
  const datos = x ? `${km(x.fin)} · ${num(x.sobe)} m ${textosFicha[lang].deSubida}` : textosInicio[lang].lugar
  const [fondo, simbolo, titular, texto] = await Promise.all([ler('data/portada/social.jpg'), sharp(await ler('public/marca/simbolo.svg'), { density: 200 }).resize(108).png().toBuffer(), ler('data/portada/archivo-titular.ttf'), ler('data/portada/archivo-texto.ttf')])
  const png = new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', padding: '40px 60px', color: '#1d2522', fontFamily: 'texto', backgroundImage: `url(data:image/jpeg;base64,${fondo.toString('base64')})`, backgroundSize: '1200px 630px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontFamily: 'titular', fontSize: 36 }}>
          <img src={`data:image/png;base64,${simbolo.toString('base64')}`} width={54} height={54} alt="" />
          ghamusinos
        </div>
        <div style={{ display: 'flex', marginTop: 34, maxWidth: 620, fontFamily: 'titular', fontSize: titulo.length > 26 ? 78 : 98, lineHeight: 0.95, letterSpacing: '-0.018em' }}>{titulo}</div>
        <div style={{ display: 'flex', marginTop: 24, fontSize: 34 }}>{datos}</div>
      </div>
    ),
    { width: 1200, height: 630, fonts: [{ name: 'titular', data: titular }, { name: 'texto', data: texto }] },
  )
  // Messaging apps drop heavy pictures, so not the PNG.
  const jpg = await sharp(Buffer.from(await png.arrayBuffer())).jpeg({ quality: 84, mozjpeg: true }).toBuffer()
  return new Response(new Uint8Array(jpg), { headers: { 'content-type': 'image/jpeg' } })
}
