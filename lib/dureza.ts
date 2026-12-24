import {
  PASO, lonxitude, metrosEquivalentes, minutosAndando, pendente, tramoEn, type Dificultade, type Mostra, type Ruta, type Tramo,
} from './ruta.ts'

// Our own limits, explained to the reader in /como-medimos. Change them there too: it reads these constants.
/** Steepest ground, in %, that counts as runnable. */
export const CORRIBLE = { subida: 15, baixada: 25, dificultade: 3 }
/** A key climb gains at least `minimo` metres; a dip of less than `respiro` metres does not end it. */
export const SUBIDA = { minimo: 75, respiro: 30 }
/** Two stretches of asphalt closer than this, in metres, are the same way out. */
export const SAIDA = 500

/** Stretch of the route, in metres from the start. */
export type Treito = { de: number; a: number }
export type Subida = Treito & { sobe: number; media: number }

export function subidasClave(mostras: Mostra[]): Subida[] {
  const alt = mostras.map((m) => m[2])
  const saida: Subida[] = []
  let [pe, cume] = [0, 0]
  const pechar = () => {
    const sobe = alt[cume] - alt[pe]
    if (sobe < SUBIDA.minimo) return
    // The flat ends do not belong to the climb: leave out the first and last 3 % of the gain.
    const de = pe + alt.slice(pe, cume).findLastIndex((v) => v <= alt[pe] + sobe * 0.03)
    const a = de + alt.slice(de, cume + 1).findIndex((v) => v >= alt[cume] - sobe * 0.03)
    const ganancia = alt[a] - alt[de]
    saida.push({ de: de * PASO, a: a * PASO, sobe: ganancia, media: (ganancia / ((a - de) * PASO)) * 100 })
  }
  alt.forEach((v, i) => {
    if (v > alt[cume]) cume = i
    else if (alt[cume] - v > SUBIDA.respiro) {
      pechar()
      pe = cume = i
    } else if (v < alt[pe]) pe = cume = i
  })
  pechar()
  return saida
}

export function metrosCorribles(mostras: Mostra[], tramos: Tramo[]) {
  let total = 0
  for (let d = PASO / 2; d < (mostras.length - 1) * PASO; d += PASO) {
    const p = pendente(mostras, d)
    const { tipo, dificultade = 1 } = tramoEn(tramos, d)
    if (p <= CORRIBLE.subida && p >= -CORRIBLE.baixada && tipo !== 'escaleiras' && dificultade <= CORRIBLE.dificultade) total += PASO
  }
  return total
}

/** Where the route is on a street or road, so that somebody can leave it or be picked up. */
export function saidas(tramos: Tramo[], fin: number): Treito[] {
  const treitos: Treito[] = []
  tramos.forEach(({ ata, tipo }, i) => {
    if (tipo !== 'urbano') return
    const [de, a] = [tramos[i - 1]?.ata ?? 0, Math.min(ata, fin)]
    const ultimo = treitos.at(-1)
    if (ultimo && de - ultimo.a < SAIDA) ultimo.a = a
    else treitos.push({ de, a })
  })
  return treitos
}

/** Effort of MIDE, from the walking time. */
export const esforzo = (minutos: number) => (1 + [60, 180, 360, 600].filter((m) => minutos > m).length) as Dificultade

export function dureza(r: Ruta) {
  const fin = lonxitude(r)
  const [, , , sobe, baixa] = r.mostras.at(-1)!
  const alts = r.mostras.map((m) => m[2])
  const andando = minutosAndando(fin, sobe, baixa)
  const notas = r.tramos.map((t) => t.dificultade)
  const avaliados = r.tramos.reduce((s, t, i) => s + (t.dificultade ? Math.min(t.ata, fin) - (r.tramos[i - 1]?.ata ?? 0) : 0), 0)
  const fóra = saidas(r.tramos, fin)
  // Start and end count as ways out.
  const bordos = [{ de: 0, a: 0 }, ...fóra, { de: fin, a: fin }]
  const illado = bordos.slice(1).map((b, i) => ({ de: bordos[i].a, a: b.de })).sort((x, y) => y.a - y.de - (x.a - x.de))[0]
  return {
    fin,
    sobe,
    baixa,
    min: Math.min(...alts),
    max: Math.max(...alts),
    andando,
    mide: {
      medio: r.mide?.medio,
      itinerario: r.mide?.itinerario,
      // The hardest section decides, and one section without rating could be it.
      desprazamento: notas.every((n) => n !== undefined) ? (Math.max(...notas) as Dificultade) : undefined,
      esforzo: esforzo(andando),
    },
    kmEsforzo: fin / 1000 + sobe / 100,
    corrible: metrosCorribles(r.mostras, r.tramos) / fin,
    /** Part of the route with rated ground, 0 to 1. */
    avaliado: avaliados / fin,
    equivalente: metrosEquivalentes(r.mostras, r.tramos).at(-1)!,
    subidas: subidasClave(r.mostras),
    saidas: fóra,
    illado,
  }
}
