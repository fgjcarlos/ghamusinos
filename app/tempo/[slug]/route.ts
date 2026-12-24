import { dureza } from '@/lib/dureza'
import { rutas } from '@/lib/rutas'
import { lerTempo } from '@/lib/tempo'

/** The weather goes through here so that nobody else learns who is reading. */
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const ruta = rutas.find((r) => r.slug === slug)
  if (!ruta) return new Response(null, { status: 404 })
  const tempo = await lerTempo(ruta.concello.id, dureza(ruta).max - ruta.mostras[0][2])
  return Response.json(tempo, { headers: { 'Cache-Control': tempo.previsión && tempo.avisos ? 'public, max-age=300' : 'no-store' } })
}
