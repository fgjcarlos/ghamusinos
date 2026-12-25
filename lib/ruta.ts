import type { Fondo } from './foto.ts'
import type { Plano } from './plano.ts'

export type Lingua = 'gl' | 'es'
export type Texto = Record<Lingua, string>
export const TIPOS = ['sendeiro', 'pista', 'empedrado', 'urbano', 'escaleiras'] as const
export type TipoTramo = (typeof TIPOS)[number]

/** Difficulty of the ground, 1 to 5: the "desplazamiento" scale of MIDE. */
export const NIVEIS = [1, 2, 3, 4, 5] as const
export type Dificultade = (typeof NIVEIS)[number]

/** Parts of MIDE that only a person can rate, on the hill. */
export type Mide = Partial<Record<'medio' | 'itinerario', Dificultade>>

/** What to know before going. What is missing shows as not confirmed: never guess it. */
export const ASPECTOS = ['acceso', 'aparcamento', 'auga', 'cobertura', 'cans', 'nenos', 'epoca'] as const
export type Practico = Partial<Record<(typeof ASPECTOS)[number], Texto>>

/** What a route is good for and what it is about. Written by hand in ficha.json; figures are never tags. */
export const PARA = ['senderismo', 'trail'] as const
export const TEMAS = ['monte', 'costa', 'historia', 'petroglifos', 'miradoiro'] as const
export type Para = (typeof PARA)[number]
export type Tema = (typeof TEMAS)[number]

/** Up to metre `ata`. Without `dificultade` nobody has rated it yet. */
export type Tramo = { ata: number; tipo: TipoTramo; dificultade?: Dificultade }
export type Modo = 'andar' | 'correr'

/** [lon, lat, altitude, accumulated ascent, accumulated descent], one every PASO metres */
export type Mostra = [number, number, number, number, number]

type Orixe = {
  estado: 'documentado' | 'tradicion' | 'sen-confirmar'
  fonte: { nome: string; url: string }
}

/** History of the area that is not at one spot of the route. */
export type Relato = Orixe & { id: string; nome: Texto; texto: Texto }

/** History points must be signposted or public monuments: never give away an unprotected site. */
export type Punto = Partial<Orixe> & {
  id: string
  tipo: 'historia' | 'auga'
  lat: number
  lon: number
  nome: Texto
  texto?: Texto
  /** There is a drawing in public/rutas/<slug>/<id>.webp, 784 × 356. */
  imaxe?: boolean
}

export type Ruta = {
  slug: string
  nome: Texto
  provisional: boolean
  para: Para[]
  temas: Tema[]
  /** The history point, with a drawing, that stands for the route in lists. */
  destacado: string
  /** Whose weather to ask for: INE code, and the name as in AEMET's address. */
  concello: { id: number; nome: string }
  puntos: (Punto & { d: number })[]
  arredor?: Relato[]
  cimas: { nome: string; alt: number; lat: number; lon: number }[]
  tramos: Tramo[]
  mide?: Mide
  practico?: Practico
  mostras: Mostra[]
  fondo: Fondo
  plano: Plano
}

export const PASO = 10
const RADIO = 6371008.8
const rad = (g: number) => (g * Math.PI) / 180

export function distancia(a: readonly number[], b: readonly number[]) {
  const h =
    Math.sin(rad(b[1] - a[1]) / 2) ** 2 +
    Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(rad(b[0] - a[0]) / 2) ** 2
  return 2 * RADIO * Math.asin(Math.sqrt(h))
}

/** Points every PASO metres along the line. The tail shorter than PASO is dropped. */
export function remostrar(liña: [number, number][]): [number, number][] {
  const saida: [number, number][] = [liña[0]]
  let falta = PASO
  for (let i = 1; i < liña.length; i++) {
    const [a, b] = [liña[i - 1], liña[i]]
    const longo = distancia(a, b)
    let feito = falta
    for (; feito <= longo; feito += PASO) {
      const t = feito / longo
      saida.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
    }
    falta = feito - longo
  }
  return saida
}

export function suavizar(valores: number[], radio: number) {
  return valores.map((_, i) => {
    const xanela = valores.slice(Math.max(0, i - radio), i + radio + 1)
    return xanela.reduce((s, v) => s + v, 0) / xanela.length
  })
}

/** Same method for every route: 70 m moving average over the terrain model, then add every rise and fall. */
export function conDesnivel(puntos: [number, number][], altitudes: number[]): Mostra[] {
  let sobe = 0
  let baixa = 0
  const alt = suavizar(altitudes, 3)
  return puntos.map(([lon, lat], i) => {
    const dif = i ? alt[i] - alt[i - 1] : 0
    if (dif > 0) sobe += dif
    else baixa -= dif
    return [lon, lat, alt[i], sobe, baixa]
  })
}

/** What is wrong in a tramos.json written by hand, for a route of `fin` metres. */
export function errosTramos(tramos: Tramo[], fin: number) {
  const erros = tramos.flatMap(({ ata, tipo, dificultade, ...resto }, i) => [
    ata > (tramos[i - 1]?.ata ?? 0) ? '' : `ata ${ata} is not after the one before`,
    TIPOS.includes(tipo) ? '' : `unknown tipo "${tipo}"`,
    dificultade === undefined || NIVEIS.includes(dificultade) ? '' : `dificultade ${dificultade} is not 1 to 5`,
    ...Object.keys(resto).map((k) => `unknown field "${k}"`),
  ].filter(Boolean).map((e) => `section ${i + 1}: ${e}`))
  const ultimo = tramos.at(-1)?.ata ?? 0
  if (Math.abs(ultimo - fin) > 100) erros.push(`the last section ends at ${ultimo} m and the route at ${fin} m`)
  return erros
}

/** Same for the optional parts of ficha.json. */
const ESTADOS = ['documentado', 'tradicion', 'sen-confirmar']

/** History without its source, its state or one of the languages is not published. */
export const errosHistoria = (relatos: Partial<Relato>[]) => relatos.flatMap(({ id, nome, texto, estado, fonte }) => [
  nome?.gl && nome.es && texto?.gl && texto.es ? '' : `${id}: nome and texto, each with gl and es`,
  estado && ESTADOS.includes(estado) ? '' : `${id}: estado must be ${ESTADOS.join(', ')}`,
  fonte?.nome && fonte.url?.startsWith('https://') ? '' : `${id}: fonte needs nome and an https url`,
].filter(Boolean))

export const errosFicha = ({ mide = {}, practico = {} }: Pick<Ruta, 'mide' | 'practico'>) => [
  ...Object.entries(mide).filter(([k, v]) => !['medio', 'itinerario'].includes(k) || !NIVEIS.includes(v)).map(([k, v]) => `mide.${k}: ${v} (medio and itinerario, 1 to 5)`),
  ...Object.entries(practico).filter(([k, v]) => !(ASPECTOS as readonly string[]).includes(k) || !v.gl || !v.es).map(([k]) => `practico.${k}: ${ASPECTOS.join(', ')}, each with gl and es`),
]

export const errosEtiquetas = ({ para = [], temas = [], destacado, puntos }: Partial<Pick<Ruta, 'para' | 'temas' | 'destacado'>> & { puntos: Punto[] }) => [
  para.length && para.every((p) => PARA.includes(p)) ? '' : `para: one or more of ${PARA.join(', ')}`,
  temas.length && temas.every((t) => TEMAS.includes(t)) ? '' : `temas: one or more of ${TEMAS.join(', ')}`,
  puntos.some((p) => p.id === destacado && p.tipo === 'historia' && p.imaxe) ? '' : 'destacado: the id of a history point on the route with "imaxe": true',
].filter(Boolean)

export const lonxitude = (r: Ruta) => (r.mostras.length - 1) * PASO

export function en(mostras: Mostra[], d: number): Mostra {
  const i = Math.min(Math.max(d / PASO, 0), mostras.length - 1)
  const a = mostras[Math.floor(i)]
  const b = mostras[Math.ceil(i)]
  return a.map((v, k) => v + (b[k] - v) * (i % 1)) as Mostra
}

/** Slope in %, measured over 60 m. */
export function pendente(mostras: Mostra[], d: number) {
  const fin = (mostras.length - 1) * PASO
  const de = Math.max(0, d - 30)
  const a = Math.min(fin, d + 30)
  return ((en(mostras, a)[2] - en(mostras, de)[2]) / (a - de)) * 100
}

/** MIDE walking time in minutes: 4 km/h, 400 m/h up, 600 m/h down; the larger plus half the smaller. */
export function minutosAndando(d: number, sobe: number, baixa: number) {
  const plano = d / 4000
  const vertical = sobe / 400 + baixa / 600
  return 60 * (Math.max(plano, vertical) + Math.min(plano, vertical) / 2)
}

export const tramoEn = (tramos: Tramo[], d: number) => tramos.find((t) => d < t.ata) ?? tramos.at(-1)!

/** How much slower running gets on each ground: by its rating or, without one, by its type. Not calibrated yet. */
export const FREO = {
  nivel: { 1: 1, 2: 1.05, 3: 1.15, 4: 1.5, 5: 2.5 } as Record<Dificultade, number>,
  tipo: { urbano: 1, pista: 1.05, sendeiro: 1.1, empedrado: 1.15, escaleiras: 1.25 } as Record<TipoTramo, number>,
}

/**
 * Flat-equivalent metres at each sample: running cost on slopes by Minetti et al. (2002), times the ground.
 * shortcut: descents never count below 0.85; calibrate it and FREO with recorded runs.
 */
export function metrosEquivalentes(mostras: Mostra[], tramos: Tramo[]) {
  let total = 0
  return mostras.map((_, k) => {
    if (k) {
      const i = Math.min(0.45, Math.max(-0.45, pendente(mostras, (k - 0.5) * PASO) / 100))
      const custo = 155.4 * i ** 5 - 30.4 * i ** 4 - 43.3 * i ** 3 + 46.3 * i ** 2 + 19.5 * i + 3.6
      const { tipo, dificultade } = tramoEn(tramos, (k - 0.5) * PASO)
      total += PASO * Math.max(0.85, custo / 3.6) * (dificultade ? FREO.nivel[dificultade] : FREO.tipo[tipo])
    }
    return total
  })
}

export function estado(r: Ruta, d: number) {
  const tramo = tramoEn(r.tramos, d)
  const [lon, lat, altitude, sobe, baixa] = en(r.mostras, d)
  const seguinte = (tipo: Punto['tipo']) =>
    r.puntos.filter((p) => p.tipo === tipo && p.d >= d).sort((a, b) => a.d - b.d)[0]
  return {
    lon,
    lat,
    altitude,
    sobe,
    baixa,
    porSubir: r.mostras.at(-1)![3] - sobe,
    pendente: pendente(r.mostras, d),
    tramo: tramo.tipo,
    dificultade: tramo.dificultade,
    auga: seguinte('auga'),
    historia: seguinte('historia'),
    preto: r.puntos.find((p) => p.tipo === 'historia' && Math.abs(p.d - d) <= 150),
  }
}
