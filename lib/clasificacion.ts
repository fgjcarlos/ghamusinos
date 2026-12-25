import { dureza } from './dureza.ts'
import { PARA, TEMAS, distancia, type Dificultade, type Para, type Ruta, type Tema, type Texto } from './ruta.ts'

/** Upper limit of each band, in metres. The listing shows these numbers, so change them only here. */
export const CORTES = { distancia: [8000, 15000], subida: [250, 600] } as const

/** The filters and their values, in the order they are shown and written in the address. */
export const FILTROS = {
  tema: TEMAS,
  para: PARA,
  distancia: ['curta', 'media', 'longa'],
  subida: ['pouca', 'media', 'moita'],
  esforzo: ['baixo', 'medio', 'alto'],
} as const
export type Filtro = keyof typeof FILTROS
export const NOMES = Object.keys(FILTROS) as Filtro[]
export type Escolla = Partial<Record<Filtro, string[]>>

/** What lists need to know of a route: its track stays on the server. */
export type Resumo = {
  slug: string
  nome: Texto
  provisional: boolean
  para: Para[]
  temas: Tema[]
  circular: boolean
  fin: number
  sobe: number
  andando: number
  esforzo: Dificultade
  destacado: { id: string; nome: Texto; d: number }
}
/** A route without a track yet: only its name and what it is about. */
export type Seguinte = { id: string; nome: string; temas: Tema[] }

/** Start and end close enough to need no way back. */
export const eCircular = (r: Pick<Ruta, 'mostras'>) => distancia(r.mostras[0], r.mostras.at(-1)!) < 200

export function resumir(r: Ruta): Resumo {
  const { fin, sobe, andando, mide } = dureza(r)
  const { id, nome, d } = r.puntos.find((p) => p.id === r.destacado)!
  return { slug: r.slug, nome: r.nome, provisional: r.provisional, para: r.para, temas: r.temas, circular: eCircular(r), fin, sobe, andando, esforzo: mide.esforzo, destacado: { id, nome, d } }
}

const banda = (valor: number, cortes: readonly number[]) => cortes.filter((c) => valor > c).length

function valores(r: Resumo): Record<Filtro, readonly string[]> {
  return {
    tema: r.temas,
    para: r.para,
    distancia: [FILTROS.distancia[banda(r.fin, CORTES.distancia)]],
    subida: [FILTROS.subida[banda(r.sobe, CORTES.subida)]],
    // Effort of MIDE: 1 and 2 are up to 3 hours, 3 up to 6, 4 and 5 more.
    esforzo: [FILTROS.esforzo[banda(r.esforzo, [2, 3])]],
  }
}

/** Any of the values chosen in a filter, and all the filters. What a route does not say, it does not meet. */
const cumpre = (ten: Partial<Record<Filtro, readonly string[]>>, escolla: Escolla) =>
  NOMES.every((f) => !escolla[f]?.length || escolla[f].some((v) => ten[f]?.includes(v)))

export const filtrar = (rutas: Resumo[], escolla: Escolla) => rutas.filter((r) => cumpre(valores(r), escolla))
export const filtrarSeguintes = (seguintes: Seguinte[], escolla: Escolla) => seguintes.filter((s) => cumpre({ tema: s.temas }, escolla))

/** From the address, leaving out what does not exist. */
export function lerEscolla(busca: string): Escolla {
  const q = new URLSearchParams(busca)
  return Object.fromEntries(NOMES.flatMap((f) => {
    const pedidos = q.get(f)?.split(',') ?? []
    const v = FILTROS[f].filter((x) => pedidos.includes(x))
    return v.length ? [[f, v]] : []
  }))
}

/** To the address: '' or '?tema=costa,monte&distancia=curta'. */
export function escribirEscolla(escolla: Escolla) {
  const partes = NOMES.flatMap((f) => (escolla[f]?.length ? [`${f}=${escolla[f].join(',')}`] : []))
  return partes.length ? `?${partes.join('&')}` : ''
}

export function alternar(escolla: Escolla, f: Filtro, valor: string): Escolla {
  const antes = escolla[f] ?? []
  return { ...escolla, [f]: antes.includes(valor) ? antes.filter((v) => v !== valor) : FILTROS[f].filter((v) => v === valor || antes.includes(v)) }
}
