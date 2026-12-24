import type { Texto } from './ruta.ts'

/** A morning or an afternoon. Temperatures in °C, as [lowest, highest]. */
export type Parte = {
  dia: 0 | 1 | 2
  cando: 'maña' | 'tarde'
  ceo: Texto
  choiva?: number
  treboada?: number
  saida: [number, number]
  cume: [number, number]
  refacho?: number
  /** Sunset, HH:MM. */
  solpor?: string
}
/** Level 1 yellow, 2 orange, 3 red. Times are local, without zone. */
export type Aviso = { nivel: 1 | 2 | 3; tipo: Texto; de: string; ata: string }
export type Tempo = {
  /** Missing when AEMET does not answer. */
  previsión?: { elaborada: string; partes: Parte[] }
  /** Missing when MeteoGalicia does not answer: that is not the same as no warnings. */
  avisos?: { consultados: string; lista: Aviso[] }
}

type Hora = { h: number; ceo?: string; nome?: string; temperatura?: number; refacho?: number }
export type Previsión = {
  elaborada: string
  dias: { data: string; solpor?: string; horas: Hora[]; choiva: Record<string, number>; treboada: Record<string, number> }[]
}

/** How much colder it gets for each metre up: the standard atmosphere. */
export const GRADIENTE = 0.0065

const NUBES: Record<string, Texto> = {
  intervalos: { gl: 'Intervalos nubosos', es: 'Intervalos nubosos' },
  nuboso: { gl: 'Nubrado', es: 'Nuboso' },
  moi: { gl: 'Moi nubrado', es: 'Muy nuboso' },
  cuberto: { gl: 'Cuberto', es: 'Cubierto' },
}
const SOS: Record<string, Texto> = {
  11: { gl: 'Despexado', es: 'Despejado' },
  12: { gl: 'Pouco nubrado', es: 'Poco nuboso' },
  13: NUBES.intervalos, 14: NUBES.nuboso, 15: NUBES.moi, 16: NUBES.cuberto,
  17: { gl: 'Nubes altas', es: 'Nubes altas' },
  81: { gl: 'Néboa', es: 'Niebla' },
  82: { gl: 'Brétema', es: 'Bruma' },
  83: { gl: 'Calima', es: 'Calima' },
}
/** First digit of AEMET's code: what falls, and how much it matters on the hill. */
const CAE: Record<string, { peso: number; desde: number; texto: Texto }> = {
  4: { peso: 2, desde: 3, texto: { gl: 'con choiva escasa', es: 'con lluvia escasa' } },
  2: { peso: 3, desde: 3, texto: { gl: 'con choiva', es: 'con lluvia' } },
  7: { peso: 4, desde: 1, texto: { gl: 'con neve escasa', es: 'con nieve escasa' } },
  3: { peso: 5, desde: 3, texto: { gl: 'con neve', es: 'con nieve' } },
  6: { peso: 6, desde: 1, texto: { gl: 'con treboada e choiva escasa', es: 'con tormenta y lluvia escasa' } },
  5: { peso: 7, desde: 1, texto: { gl: 'con treboada', es: 'con tormenta' } },
}
const peso = (ceo: string) => CAE[ceo[0]]?.peso ?? (ceo === '81' ? 1 : 0)

/** A code we do not know keeps AEMET's own words. */
export function nomeCeo(ceo: string, deles: string): Texto {
  const cae = CAE[ceo[0]]
  const nubes = cae && Object.values(NUBES)[Number(ceo[1]) - cae.desde]
  if (nubes) return { gl: `${nubes.gl} ${cae.texto.gl}`, es: `${nubes.es} ${cae.texto.es}` }
  return SOS[ceo] ?? { gl: deles, es: deles }
}

/** AEMET's hourly forecast of a municipality. Throws if it is not what we expect. */
export function lerPrevisión(xml: string): Previsión {
  const elaborada = xml.match(/<elaborado>(\d{4}-\d\d-\d\dT\d\d:\d\d)/)?.[1]
  const dias = [...xml.matchAll(/<dia fecha="([\d-]+)"([^>]*)>([\s\S]*?)<\/dia>/g)].map(([, data, atributos, dentro]) => {
    const valores = (nome: string) =>
      Object.fromEntries([...dentro.matchAll(new RegExp(`<${nome} periodo="(\\d+)"[^>]*>(-?\\d+)</${nome}>`, 'g'))].map((m) => [m[1], Number(m[2])]))
    const [temperatura, refacho] = [valores('temperatura'), valores('racha_max')]
    const ceos = new Map([...dentro.matchAll(/<estado_cielo periodo="(\d+)" descripcion="([^"]*)">(\d+)n?</g)].map((m) => [m[1], m]))
    const horas = Object.keys(temperatura).sort().map((h) => ({ h: Number(h), temperatura: temperatura[h], refacho: refacho[h], ceo: ceos.get(h)?.[3], nome: ceos.get(h)?.[2].trim() }))
    return { data, solpor: atributos.match(/ocaso="(\d\d:\d\d)"/)?.[1], horas, choiva: valores('prob_precipitacion'), treboada: valores('prob_tormenta') }
  })
  if (!elaborada || !dias.some((d) => d.horas.length)) throw new Error('AEMET: unexpected forecast')
  return { elaborada, dias }
}

const FRANXAS = [
  { cando: 'maña', de: 7, ata: 13, clave: '0713' },
  { cando: 'tarde', de: 13, ata: 19, clave: '1319' },
] as const

/** The next four mornings and afternoons. `agora` is local, YYYY-MM-DDTHH:MM; `desnivel`, metres from the start to the top. */
export function partes({ dias }: Previsión, agora: string, desnivel: number): Parte[] {
  const [hoxe, hora] = [agora.slice(0, 10), Number(agora.slice(11, 13))]
  return dias.flatMap((d) => {
    const dia = Math.round((Date.parse(d.data) - Date.parse(hoxe)) / 864e5)
    if (dia < 0 || dia > 2) return []
    return FRANXAS.flatMap(({ cando, de, ata, clave }): Parte[] => {
      const horas = d.horas.filter(({ h }) => h >= de && h < ata && (dia > 0 || h >= hora))
      // The last day of the forecast stops halfway: half an afternoon would mislead.
      if (horas.at(-1)?.h !== ata - 1) return []
      const temperaturas = horas.map((x) => x.temperatura!)
      const saida: [number, number] = [Math.min(...temperaturas), Math.max(...temperaturas)]
      const refachos = horas.flatMap((x) => x.refacho ?? [])
      const ceos = horas.filter((x) => x.ceo)
      const veces = (ceo?: string) => ceos.filter((x) => x.ceo === ceo).length
      // The worst sky of those hours; if none matters, the most frequent.
      const peor = ceos.sort((a, b) => peso(b.ceo!) - peso(a.ceo!) || veces(b.ceo) - veces(a.ceo))[0]
      if (!peor) return []
      return [{
        dia: dia as Parte['dia'], cando, saida,
        ceo: nomeCeo(peor.ceo!, peor.nome!),
        cume: saida.map((t) => Math.round(t - desnivel * GRADIENTE)) as [number, number],
        choiva: d.choiva[clave], treboada: d.treboada[clave],
        refacho: refachos.length ? Math.max(...refachos) : undefined,
        solpor: cando === 'tarde' ? d.solpor : undefined,
      }]
    })
  }).slice(0, 4)
}

/** MeteoGalicia's warnings for a municipality. Throws rather than losing one it cannot read. */
export function lerAvisos(json: unknown, concello: number): Aviso[] {
  const dias = (json as { listaDiaConcellos?: { listaAvisosConcellos?: Record<string, unknown>[] }[] })?.listaDiaConcellos
  if (!Array.isArray(dias) || !dias.length) throw new Error('MeteoGalicia: unexpected warnings')
  const avisos = new Map<string, Aviso>()
  for (const { listaAvisosConcellos } of dias) {
    if (!Array.isArray(listaAvisosConcellos)) throw new Error('MeteoGalicia: unexpected warnings')
    for (const cru of listaAvisosConcellos) {
      // Their guide and their data do not agree on capitals.
      const a = Object.fromEntries(Object.entries(cru).map(([k, v]) => [k.toLowerCase(), v]))
      if (!Number(a.idconcello)) throw new Error('MeteoGalicia: unexpected warning')
      if (Number(a.idconcello) !== concello || Number(a.idnivel) === 0) continue
      const aviso = { nivel: Number(a.idnivel), tipo: { gl: a.tipoalerta_gl, es: a.tipoalerta_es }, de: String(a.dataini).slice(0, 16), ata: String(a.datafin).slice(0, 16) } as Aviso
      if (![1, 2, 3].includes(aviso.nivel) || !aviso.tipo.gl || !aviso.tipo.es || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(aviso.de) || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(aviso.ata)) throw new Error('MeteoGalicia: unexpected warning')
      avisos.set(JSON.stringify(aviso), aviso)
    }
  }
  return [...avisos.values()].sort((a, b) => b.nivel - a.nivel || a.de.localeCompare(b.de))
}

/** Local time in Galicia, YYYY-MM-DDTHH:MM. */
export const local = (ms: number) =>
  new Intl.DateTimeFormat('sv', { timeZone: 'Europe/Madrid', dateStyle: 'short', timeStyle: 'short' }).format(ms).replace(' ', 'T')

const MINUTO = 60_000
type Gardado = { valor?: unknown; cando: number; seguinte: number; pedindo?: Promise<void> }
const gardados = new Map<string, Gardado>()

/** One request at a time and every 20 minutes at most. If the source fails, the last answer serves for `vello`. */
export async function lembrar<T>(clave: string, vello: number, pedir: () => Promise<T>, agora = Date.now) {
  const g: Gardado = gardados.get(clave) ?? { cando: 0, seguinte: 0 }
  gardados.set(clave, g)
  if (agora() >= g.seguinte) {
    g.pedindo ??= pedir().then(
      (valor) => { Object.assign(g, { valor, cando: agora(), seguinte: agora() + 20 * MINUTO }) },
      (e) => { g.seguinte = agora() + MINUTO; console.error(clave, String(e)) },
    ).finally(() => { g.pedindo = undefined })
  }
  await g.pedindo
  return g.valor !== undefined && agora() - g.cando <= vello ? { valor: g.valor as T, cando: g.cando } : undefined
}

async function pedir(url: string) {
  const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(6000) })
  if (!r.ok) throw new Error(`${r.status}`)
  return r
}

export async function lerTempo(concello: number, desnivel: number): Promise<Tempo> {
  const [p, a] = await Promise.all([
    lembrar(`aemet ${concello}`, 6 * 60 * MINUTO, async () =>
      lerPrevisión(new TextDecoder('iso-8859-15').decode(await (await pedir(`https://www.aemet.es/xml/municipios_h/localidad_h_${concello}.xml`)).arrayBuffer()))),
    lembrar(`avisos ${concello}`, 60 * MINUTO, async () =>
      lerAvisos(await (await pedir(`https://servizos.meteogalicia.gal/mgrss/predicion/adversos/jsonAvisosConcellos.action?idConcello=${concello}&dia=-1`)).json(), concello)),
  ])
  const agora = local(Date.now())
  const lista = p ? partes(p.valor, agora, desnivel) : []
  return {
    previsión: p && lista.length ? { elaborada: p.valor.elaborada, partes: lista } : undefined,
    avisos: a && { consultados: local(a.cando), lista: a.valor.filter((x) => x.ata > agora) },
  }
}
