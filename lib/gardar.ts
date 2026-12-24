import type { Ruta, Texto } from './ruta.ts'

export type Gardada = { slug: string; nome: Texto; bytes: number; cando: number }

const CACHE = 'ruta-'
const FICHA = '/gardada.json'
const LINGUAS = ['gl', 'es']

/** Needs HTTPS, and some private windows do not have it. */
export const sePode = () => 'serviceWorker' in navigator && 'caches' in window

/** Addresses of what a page or a style sheet needs to be seen. */
export function pezas(texto: string, base: string): string[] {
  const soltas = texto.matchAll(/(?<![\w.:-])\/(?:_next\/static|rutas|marca)\/[\w./~%-]+\.(?:js|css|woff2|webp|svg)/g)
  const estilo = texto.matchAll(/url\(["']?([^"')]+\.woff2)[^)]*\)/g)
  return [...new Set([...[...soltas].map((m) => m[0]), ...[...estilo].map((m) => new URL(m[1], `http://x${base}`).pathname)])]
}

const paxinas = (slug: string) => LINGUAS.flatMap((l) => [`/${l}/rutas/${slug}`, `/${l}/seguridade`, `/${l}/gardadas`])

async function traer(camiño: string) {
  const r = await fetch(camiño, { cache: 'reload' })
  if (!r.ok || r.redirected) throw new Error(`${camiño}: HTTP ${r.status}`)
  const corpo = await r.blob()
  return { camiño, corpo, resposta: new Response(corpo, { headers: { 'Content-Type': r.headers.get('Content-Type') ?? '' } }) }
}

/** Downloads everything before touching the previous copy, so that a cut leaves it whole. */
export async function gardar({ slug, nome }: Pick<Ruta, 'slug' | 'nome'>, avance: (parte: number) => void = () => {}): Promise<Gardada> {
  const htmls = await Promise.all(paxinas(slug).map(traer))
  const lista = [...new Set((await Promise.all(htmls.map(async (h) => pezas(await h.corpo.text(), h.camiño)))).flat())]
  let feitas = 0
  const partes = await Promise.all(lista.map(async (camiño) => {
    const x = await traer(camiño)
    avance(++feitas / lista.length)
    return x
  }))
  const estilos = partes.filter((p) => p.camiño.endsWith('.css'))
  const letras = (await Promise.all(estilos.map(async (p) => pezas(await p.corpo.text(), p.camiño)))).flat().filter((x) => !lista.includes(x))
  const todo = [...htmls, ...partes, ...await Promise.all([...new Set(letras)].map(traer))]

  const gardada: Gardada = { slug, nome, bytes: todo.reduce((n, x) => n + x.corpo.size, 0), cando: Date.now() }
  const cache = await caches.open(CACHE + slug)
  const habia = Boolean(await cache.match(FICHA))
  try {
    await Promise.all(todo.map((x) => cache.put(x.camiño, x.resposta)))
    await navigator.serviceWorker.register('/sw.js')
    await cache.put(FICHA, Response.json(gardada))
  } catch (e) {
    // No room left. Half a route is worse than none.
    if (!habia) await borrar(slug)
    throw e
  }
  const novas = new Set([FICHA, ...todo.map((x) => x.camiño)])
  for (const r of await cache.keys()) if (!novas.has(new URL(r.url).pathname)) await cache.delete(r)
  // The browser may still say no: then it can delete it when it needs room.
  void navigator.storage?.persist?.().catch(() => {})
  return gardada
}

export async function gardadas(): Promise<Gardada[]> {
  if (!sePode()) return []
  const nomes = (await caches.keys()).filter((n) => n.startsWith(CACHE))
  const todas = await Promise.all(nomes.map(async (n) => (await (await caches.open(n)).match(FICHA))?.json() as Promise<Gardada> | undefined))
  return todas.filter((x) => x !== undefined)
}

/** With the last one goes the worker too: nothing of ours stays on the device. */
export async function borrar(slug: string) {
  await caches.delete(CACHE + slug)
  if ((await caches.keys()).some((n) => n.startsWith(CACHE))) return
  await (await navigator.serviceWorker.getRegistration('/'))?.unregister()
}

/** Whether the website has a newer version of a saved route. */
export async function vella(slug: string, lang: string) {
  const camiño = `/${lang}/rutas/${slug}`
  const copia = await (await caches.open(CACHE + slug)).match(camiño)
  const r = await fetch(camiño, { cache: 'reload' })
  return r.ok && (await r.text()) !== (await copia?.text())
}
