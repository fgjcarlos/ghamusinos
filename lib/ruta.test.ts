import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { PAXINAS, textosAvisos } from './textos-avisos.ts'
import { xeometria } from './paseo.ts'
import { camara } from './camara.ts'
import { dureza, esforzo, metrosCorribles, saidas, subidasClave } from './dureza.ts'
import {
  PASO, conDesnivel, distancia, en, errosFicha, errosHistoria, errosTramos, estado, lonxitude, metrosEquivalentes, minutosAndando, remostrar, type Ruta,
  type Tramo,
} from './ruta.ts'

const perto = (a: number, b: number, marxe: number) => assert.ok(Math.abs(a - b) <= marxe, `${a} vs ${b}`)

/** Straight line north; altitude given by f(metres). */
const recta = (metros: number, f: (d: number) => number) => {
  const puntos = remostrar([[-8.85, 42.1], [-8.85, 42.1 + metros / 111195]])
  return conDesnivel(puntos, puntos.map((_, i) => f(i * PASO)))
}

test('resampling keeps the spacing across uneven segments', () => {
  const p = remostrar([[-8.85, 42.1], [-8.85, 42.10003], [-8.85, 42.1009], [-8.85, 42.101]])
  assert.equal(p.length, 12)
  for (let i = 1; i < p.length; i++) perto(distancia(p[i - 1], p[i]), PASO, 0.01)
})

test('ascent and descent add up on a hill', () => {
  const [, , , sobe, baixa] = recta(2000, (d) => (d < 1000 ? d / 10 : 200 - d / 10)).at(-1)!
  // The 70 m average trims about 1.6 m at each end and at a knife-edge summit.
  perto(sobe, 100, 4)
  perto(baixa, 100, 4)
})

test('MIDE time: larger part plus half the smaller', () => {
  assert.equal(minutosAndando(4000, 0, 0), 60)
  assert.equal(minutosAndando(4000, 400, 0), 90)
  assert.equal(minutosAndando(8000, 400, 600), 180)
})

const rua: Tramo[] = [{ ata: 1000, tipo: 'urbano' }]

test('rough ground slows a runner: the rating counts before the type', () => {
  const chan = (tramo: Tramo) => metrosEquivalentes(recta(1000, () => 50), [tramo]).at(-1)!
  perto(chan({ ata: 1000, tipo: 'sendeiro' }), 1100, 1)
  perto(chan({ ata: 1000, tipo: 'sendeiro', dificultade: 4 }), 1500, 1)
})

test('running costs more uphill and the same on the flat', () => {
  perto(metrosEquivalentes(recta(1000, () => 50), rua).at(-1)!, 1000, 1)
  assert.ok(metrosEquivalentes(recta(1000, (d) => d / 10), rua).at(-1)! > 1500)
})

const ruta: Ruta = {
  slug: 'x', nome: { gl: '', es: '' }, provisional: true, para: ['trail'], temas: ['monte'], destacado: 'x', concello: { id: 36003, nome: 'Baiona' }, cimas: [],
  mostras: recta(1000, (d) => d / 10),
  fondo: { x: 0, y: 0, lado: 32, marxe: 5 },
  plano: { x: 0, y: 0, ancho: 100, alto: 100 },
  tramos: [{ ata: 400, tipo: 'pista', dificultade: 2 }, { ata: 990, tipo: 'sendeiro' }],
  puntos: [
    { id: 'h', tipo: 'historia', lat: 0, lon: 0, nome: { gl: '', es: '' }, d: 500 },
    { id: 'a', tipo: 'auga', lat: 0, lon: 0, nome: { gl: '', es: '' }, d: 300 },
  ],
}

test('live data at a distance', () => {
  const s = estado(ruta, 250)
  perto(s.pendente, 10, 0.1)
  perto(s.sobe + s.porSubir, ruta.mostras.at(-1)![3], 1e-9)
  assert.equal(s.tramo, 'pista')
  assert.equal(s.dificultade, 2)
  assert.equal(s.auga?.id, 'a')
  assert.equal(s.preto, undefined)
  const t = estado(ruta, 450)
  assert.equal(t.tramo, 'sendeiro')
  assert.equal(t.dificultade, undefined)
  assert.equal(t.auga, undefined)
  assert.equal(t.preto?.id, 'h')
})

test('start, end and out of range stay on the route', () => {
  for (const d of [-50, 0, lonxitude(ruta), 1e6]) {
    const s = estado(ruta, Math.min(Math.max(d, 0), lonxitude(ruta)))
    assert.ok(Object.values(s).every((v) => typeof v !== 'number' || Number.isFinite(v)))
  }
  assert.deepEqual(en(ruta.mostras, 1e6), ruta.mostras.at(-1))
  assert.equal(estado(ruta, lonxitude(ruta)).tramo, 'sendeiro')
})

test('mistakes in tramos.json are found', () => {
  const ben: Tramo[] = [{ ata: 400, tipo: 'empedrado', dificultade: 3 }, { ata: 990, tipo: 'sendeiro' }]
  assert.deepEqual(errosTramos(ben, 1000), [])
  const mal = [{ ata: 400, tipo: 'empedrao' }, { ata: 300, tipo: 'pista', dificultade: 6 }, { ata: 500, tipo: 'pista', dificultad: 2 }]
  assert.equal(errosTramos(mal as unknown as Tramo[], 1000).length, 5)
  assert.equal(errosTramos([], 1000).length, 1)
})

test('mistakes in the optional parts of ficha.json are found', () => {
  assert.deepEqual(errosFicha({}), [])
  assert.deepEqual(errosFicha({ mide: { medio: 2 }, practico: { cans: { gl: 'Si', es: 'Sí' } } }), [])
  const mal = { mide: { medio: 7, esforzo: 2 }, practico: { perros: { gl: 'Si', es: 'Sí' }, epoca: { gl: 'Outono' } } }
  assert.equal(errosFicha(mal as never).length, 4)
})

test('history needs both languages, a state and a source', () => {
  const ben = { id: 'x', nome: { gl: 'a', es: 'a' }, texto: { gl: 'b', es: 'b' }, estado: 'tradicion' as const, fonte: { nome: 'c', url: 'https://x.gal' } }
  assert.deepEqual(errosHistoria([ben]), [])
  assert.equal(errosHistoria([{ ...ben, texto: { gl: 'b', es: '' } }, { ...ben, estado: 'certo' as never }, { ...ben, fonte: undefined }]).length, 3)
})

test('key climbs: a short dip does not cut one, a long descent does', () => {
  // Up 100, down 20, up 100, down 100, up 90, up 20 more after a flat.
  const cotas = [0, 100, 80, 180, 80, 170, 170]
  const m = recta(6000, (d) => {
    const i = Math.min(5, Math.floor(d / 1000))
    return cotas[i] + (cotas[i + 1] - cotas[i]) * (d / 1000 - i)
  })
  const s = subidasClave(m)
  assert.equal(s.length, 2)
  perto(s[0].de, 0, 100)
  perto(s[0].a, 3000, 100)
  perto(s[0].sobe, 170, 10)
  perto(s[1].a, 5000, 100)
  assert.deepEqual(subidasClave(recta(1000, () => 50)), [])
})

test('runnable ground leaves out steep slopes, stairs and hands-on sections', () => {
  const metros = (f: (d: number) => number, tramo: Partial<Tramo> = {}) => metrosCorribles(recta(1000, f), [{ ata: 1000, tipo: 'pista', ...tramo }])
  perto(metros(() => 50), 1000, 10)
  // The averages flatten the first and last metres of any slope.
  assert.ok(metros((d) => d * 0.2) <= 60)
  perto(metros((d) => 500 - d * 0.2), 1000, 10)
  assert.equal(metros(() => 50, { tipo: 'escaleiras' }), 0)
  assert.equal(metros(() => 50, { dificultade: 4 }), 0)
})

test('ways out join asphalt that is close', () => {
  const t: Tramo[] = [{ ata: 100, tipo: 'urbano' }, { ata: 400, tipo: 'pista' }, { ata: 500, tipo: 'urbano' }, { ata: 2000, tipo: 'pista' }, { ata: 2100, tipo: 'urbano' }]
  assert.deepEqual(saidas(t, 2050), [{ de: 0, a: 500 }, { de: 2000, a: 2050 }])
})

test('MIDE: effort by hours, ground only when every section is rated', () => {
  assert.deepEqual([60, 61, 180, 326, 601].map(esforzo), [1, 2, 2, 3, 5])
  assert.equal(dureza(ruta).mide.desprazamento, undefined)
  assert.equal(dureza(ruta).avaliado, 400 / lonxitude(ruta))
  const toda = { ...ruta, tramos: ruta.tramos.map((t, i) => ({ ...t, dificultade: i ? 3 : 2 }) as Tramo) }
  assert.equal(dureza(toda).mide.desprazamento, 3)
  assert.deepEqual(dureza(ruta).illado, { de: 0, a: lonxitude(ruta) })
})

test('petroglifos: real data is coherent and the camera never jerks', () => {
  const r: Ruta = JSON.parse(readFileSync(new URL('../data/rutas/petroglifos/ruta.json', import.meta.url), 'utf8'))
  assert.deepEqual(errosTramos(r.tramos, lonxitude(r)), [])
  assert.deepEqual(errosHistoria([...r.puntos.filter((p) => p.tipo === 'historia'), ...r.arredor!]), [])
  const vista = camara(r.mostras)
  for (let d = PASO; d <= lonxitude(r); d += PASO) {
    perto(vista(d).rumbo, vista(d - PASO).rumbo, 6)
    assert.ok(distancia(vista(d).centro, r.mostras[d / PASO]) < 150)
  }
})

test('the camera of the video turns less than the one of the flight', () => {
  const { mostras } = JSON.parse(readFileSync(new URL('../data/rutas/petroglifos/ruta.json', import.meta.url), 'utf8')) as Ruta
  const xiro = (amplo: number) => {
    const vista = camara(mostras, amplo)
    return Math.max(...mostras.slice(1).map((_, i) => Math.abs(vista((i + 1) * PASO).rumbo - vista(i * PASO).rumbo)))
  }
  assert.ok(xiro(3) < xiro(1) / 3)
})

test('the drawn walk matches its pictures', () => {
  const G = xeometria(JSON.parse(readFileSync(new URL('../data/portada/perfil.json', import.meta.url), 'utf8')))
  const pintadas = readdirSync(new URL('../design/baiona/img/ilus/', import.meta.url)).filter((f) => f.startsWith('chan-'))
  assert.equal(G.pezas.length, pintadas.length)
  for (const d of [0, 820, 8430, 11020, 15600]) perto(G.dX(G.xDe(d)), d, 0.5)
  // The top of the hill is the highest ground of the drawing too.
  perto(G.solo(G.xDe(8430)), -1.6 * 524, 8)
})

test('notices say the same in both languages and their links lead somewhere', () => {
  const ligazons = (l: 'gl' | 'es', p: (typeof PAXINAS)[number]) => {
    const { seccions } = textosAvisos[l][p]
    return seccions.map(([, partes]) => partes.map((x) => [x].flat().map((y) => [...y.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1].replace(/\/(gl|es)\/|\.(gl|es)$/, '/_/')))))
  }
  for (const p of PAXINAS) {
    assert.deepEqual(ligazons('gl', p), ligazons('es', p), p)
    for (const l of ['gl', 'es'] as const) {
      for (const [, propia] of JSON.stringify(textosAvisos[l][p]).matchAll(/\]\((\/[^)]+)\)/g)) {
        assert.ok([...PAXINAS, 'como-medimos', 'gardadas'].some((x) => propia === `/${l}/${x}`), propia)
      }
    }
  }
})
