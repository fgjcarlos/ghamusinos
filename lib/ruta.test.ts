import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { camara } from './camara.ts'
import {
  PASO, conDesnivel, distancia, en, errosTramos, estado, lonxitude, metrosEquivalentes, minutosAndando, remostrar, type Ruta,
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

test('running costs more uphill and the same on the flat', () => {
  perto(metrosEquivalentes(recta(1000, () => 50)).at(-1)!, 1000, 1)
  assert.ok(metrosEquivalentes(recta(1000, (d) => d / 10)).at(-1)! > 1500)
})

const ruta: Ruta = {
  slug: 'x', nome: { gl: '', es: '' }, provisional: true, cimas: [],
  mostras: recta(1000, (d) => d / 10),
  fondo: { x: 0, y: 0, lado: 32, marxe: 5 },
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

test('petroglifos: real data is coherent and the camera never jerks', () => {
  const r: Ruta = JSON.parse(readFileSync(new URL('../data/rutas/petroglifos/ruta.json', import.meta.url), 'utf8'))
  assert.deepEqual(errosTramos(r.tramos, lonxitude(r)), [])
  for (const p of r.puntos) assert.ok(p.tipo !== 'historia' || (p.fonte && p.estado && p.texto), p.id)
  const vista = camara(r.mostras)
  for (let d = PASO; d <= lonxitude(r); d += PASO) {
    perto(vista(d).rumbo, vista(d - PASO).rumbo, 6)
    assert.ok(distancia(vista(d).centro, r.mostras[d / PASO]) < 150)
  }
})
