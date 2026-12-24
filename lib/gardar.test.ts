import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { pezas } from './gardar.ts'
import { sitio, type Plano } from './plano.ts'
import type { Ruta } from './ruta.ts'

test('saving: finds what a page and its styles need, and nothing from outside', () => {
  const html = `<link rel="stylesheet" href="/_next/static/chunks/a.css"/><script src="/_next/static/chunks/0~b-_1.js"></script>
    <img src="/rutas/x/plano.webp"/><img src="/marca/simbolo.svg"/><a href="/gl/rutas/x/voo">voo</a>
    <script>self.__next_f.push([1,"[\\"/_next/static/chunks/c.js\\",\\"/_next/static/chunks/a.css\\"]"])</script>
    <meta content="https://ghamusinos.es/rutas/x/outra.webp"/><a href="https://www.ign.es/marca/x.svg">`
  assert.deepEqual(pezas(html, '/gl/rutas/x'), ['/_next/static/chunks/a.css', '/_next/static/chunks/0~b-_1.js', '/rutas/x/plano.webp', '/marca/simbolo.svg', '/_next/static/chunks/c.js'])
  assert.deepEqual(pezas('@font-face{src:url(../media/letra.p.woff2)format("woff2")}', '/_next/static/chunks/a.css'), ['/_next/static/media/letra.p.woff2'])
})

test('petroglifos: the whole route fits on its map', () => {
  const ler = (f: string) => JSON.parse(readFileSync(new URL(`../data/rutas/petroglifos/${f}.json`, import.meta.url), 'utf8'))
  const [ruta, plano] = [ler('ruta') as Ruta, ler('plano') as Plano]
  for (const [lon, lat] of [...ruta.mostras, ...ruta.puntos.map((p) => [p.lon, p.lat])]) {
    const [x, y] = sitio(plano, lon, lat)
    assert.ok(x > 60 && y > 60 && x < plano.ancho - 60 && y < plano.alto - 60, `${lon}, ${lat}`)
  }
})
