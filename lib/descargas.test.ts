import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { FORMATOS, curto, descarga, type Formato } from './descargas.ts'
import type { Ruta } from './ruta.ts'
import { textosDescargas } from './textos-descargas.ts'

const real: Ruta = JSON.parse(readFileSync(new URL('../data/rutas/petroglifos/ruta.json', import.meta.url), 'utf8'))
const ruta: Ruta = { ...real, provisional: false, nome: { gl: 'Monte & <cume>', es: 'Monte' } }
const conta = (s: string, x: string) => s.split(x).length - 1

test('a provisional route is never written to a file', () => {
  for (const f of Object.keys(FORMATOS) as Formato[]) assert.throws(() => descarga({ ...ruta, provisional: true }, 'gl', f), /provisional/)
})

test('every format carries the line, the places, the warning and the credits', () => {
  const [n, m] = [ruta.mostras.length, ruta.puntos.length]
  const pezas = { gpx: ['<trkpt ', '<wpt '], tcx: ['<Trackpoint>', '<CoursePoint>'], kml: [/^-?[\d.]+,[\d.]+,-?[\d.]+$/gm, '<Point>'], geojson: ['],[', '"Point"'] } as const
  for (const lang of ['gl', 'es'] as const) {
    for (const f of Object.keys(FORMATOS) as Formato[]) {
      const s = descarga(ruta, lang, f)
      const [liña, punto] = pezas[f]
      assert.equal(typeof liña === 'string' ? conta(s, liña) + (f === 'geojson' ? 1 : 0) : s.match(liña)!.length, n, f)
      assert.equal(conta(s, punto), m, f)
      for (const x of [textosDescargas[lang].aviso, 'Mapterhorn', 'scne.es', 'OpenStreetMap']) assert.ok(s.includes(x), `${f} ${x}`)
      assert.doesNotMatch(s, /undefined|NaN|<cume>(?!")/, f)
    }
  }
  const [liña] = JSON.parse(descarga(ruta, 'gl', 'geojson')).features
  assert.equal(liña.geometry.coordinates[0].length, 3)
})

test('TCX: time always goes forward and names fit', () => {
  const s = descarga(ruta, 'gl', 'tcx')
  const horas = [...s.split('<Notes>')[0].matchAll(/<Time>([^<]+)/g)].map((m) => Date.parse(m[1]))
  assert.ok(horas.every((h, i) => !i || h > horas[i - 1]))
  assert.deepEqual(['Virxe da Rocha', 'San Cosme', 'Outeiro dos Lameiros', 'Santísima Trindade', 'La Arribada de la Pinta', 'Extraordinariamente'].map((x) => curto(x)), ['Virxe', 'San Cosme', 'Outeiro', 'Santísima', 'Arribada', 'Extraordin'])
})
