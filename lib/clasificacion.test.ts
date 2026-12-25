import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { alternar, escribirEscolla, filtrar, filtrarSeguintes, lerEscolla, resumir, type Resumo, type Seguinte } from './clasificacion.ts'
import { TEMAS, errosEtiquetas, type Punto, type Ruta } from './ruta.ts'

const ler = (f: string) => JSON.parse(readFileSync(new URL(`../data/rutas/${f}`, import.meta.url), 'utf8'))
const real = resumir(ler('petroglifos/ruta.json') as Ruta)
const curta: Resumo = { ...real, slug: 'curta', temas: ['costa'], para: ['senderismo'], fin: 8000, sobe: 100, esforzo: 2 }
const slugs = (busca: string) => filtrar([real, curta], lerEscolla(busca)).map((r) => r.slug)

test('the first route is sorted by its own figures', () => {
  assert.equal(real.circular, true)
  assert.deepEqual(slugs('?distancia=longa&subida=moita&esforzo=medio&para=trail&tema=petroglifos'), ['petroglifos'])
})

test('values of one filter add up, filters narrow down', () => {
  assert.deepEqual(slugs(''), ['petroglifos', 'curta'])
  assert.deepEqual(slugs('?tema=costa,monte'), ['petroglifos', 'curta'])
  assert.deepEqual(slugs('?tema=costa,monte&para=trail'), ['petroglifos'])
  assert.deepEqual(slugs('?tema=costa&para=trail'), [])
})

test('a limit belongs to the band below', () => assert.deepEqual(slugs('?distancia=curta'), ['curta']))

test('routes in preparation have themes but no figures', () => {
  const s = ler('seguintes.json') as Seguinte[]
  assert.ok(s.every((x) => x.temas.length && x.temas.every((t) => TEMAS.includes(t))))
  assert.ok(filtrarSeguintes(s, { tema: ['costa'] }).length > 0)
  assert.equal(filtrarSeguintes(s, { tema: ['costa'], distancia: ['curta'] }).length, 0)
})

test('the address keeps the choice and drops what does not exist', () => {
  const busca = '?tema=monte,costa&distancia=curta'
  assert.equal(escribirEscolla(lerEscolla(busca)), busca)
  assert.equal(escribirEscolla(lerEscolla('?tema=lúa&outro=1')), '')
  assert.equal(escribirEscolla(alternar(lerEscolla(busca), 'distancia', 'curta')), '?tema=monte,costa')
  assert.equal(escribirEscolla(alternar({}, 'tema', 'costa')), '?tema=costa')
})

test('wrong tags stop the build of a route', () => {
  const puntos = [{ id: 'a', tipo: 'historia', imaxe: true }] as Punto[]
  assert.deepEqual(errosEtiquetas({ para: ['trail'], temas: ['costa'], destacado: 'a', puntos }), [])
  assert.equal(errosEtiquetas({ para: [], temas: ['praia' as never], destacado: 'b', puntos }).length, 3)
})
