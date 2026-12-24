import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lembrar, lerAvisos, lerPrevisión, local, nomeCeo, partes } from './tempo.ts'

const hh = (h: number) => String(h).padStart(2, '0')
const horas = (de: number, ata: number, f: (h: string) => string) => Array.from({ length: ata - de }, (_, i) => f(hh(de + i))).join('\n')
const dia = (data: string, ata: number, ceo = (_: string) => ['12', 'Poco nuboso']) => `
  <dia fecha="${data}" orto="09:01" ocaso="18:08">
    ${horas(0, ata, (h) => `<estado_cielo periodo="${h}" descripcion="${ceo(h)[1]}">${ceo(h)[0]}</estado_cielo>
      <temperatura periodo="${h}">${Number(h) - 8}</temperatura><sens_termica periodo="${h}">-20</sens_termica>
      <viento periodo="${h}"><direccion>S</direccion><velocidad>5</velocidad></viento><racha_max periodo="${h}">${Number(h) * 2}</racha_max>`)}
    <prob_precipitacion periodo="0713">35</prob_precipitacion><prob_precipitacion periodo="1319"/>
    <prob_tormenta periodo="1319">10</prob_tormenta>
  </dia>`
const xml = (dias: string) => `<root><elaborado>2026-12-24T19:09:09</elaborado><prediccion>${dias}</prediccion></root>`

test('weather: mornings and afternoons, the worst sky and a colder top', () => {
  const p = lerPrevisión(xml(dia('2026-12-24', 24) + dia('2026-12-25', 24, (h) => (h === '10' ? ['53n', 'Muy nuboso con tormenta'] : h === '15' ? ['81', 'Niebla '] : ['11', 'Despejado'])) + dia('2026-12-26', 16)))
  assert.equal(p.elaborada, '2026-12-24T19:09')
  const x = partes(p, '2026-12-24T15:20', 1000)
  // Today's morning is over, and the last afternoon is only half forecast.
  assert.deepEqual(x.map((y) => `${y.dia} ${y.cando}`), ['0 tarde', '1 maña', '1 tarde', '2 maña'])
  assert.deepEqual(x[0].saida, [7, 10])
  assert.deepEqual(x[1], { dia: 1, cando: 'maña', ceo: { gl: 'Moi nubrado con treboada', es: 'Muy nuboso con tormenta' }, saida: [-1, 4], cume: [-7, -2], choiva: 35, treboada: undefined, refacho: 24, solpor: undefined })
  assert.equal(x[2].ceo.gl, 'Néboa')
  assert.deepEqual([x[2].choiva, x[2].treboada, x[2].solpor], [undefined, 10, '18:08'])
  assert.equal(partes(p, '2026-12-24T19:00', 0)[0].dia, 1)
  assert.deepEqual(partes(p, '2026-12-30T10:00', 0), [])
  assert.throws(() => lerPrevisión('<html>Mantemento</html>'))
})

test('weather: every sky of AEMET has a name in both languages', () => {
  const codigos = [11, 12, 13, 14, 15, 16, 17, 23, 24, 25, 26, 33, 34, 35, 36, 43, 44, 45, 46, 51, 52, 53, 54, 61, 62, 63, 64, 71, 72, 73, 74, 81, 82, 83]
  for (const c of codigos) assert.notEqual(nomeCeo(String(c), '?').gl, '?', String(c))
  assert.equal(nomeCeo('26', '').es, 'Cubierto con lluvia')
  assert.equal(nomeCeo('71', '').es, 'Intervalos nubosos con nieve escasa')
  assert.equal(nomeCeo('99', 'Ceniza').gl, 'Ceniza')
})

test('weather: no warning is lost in silence', () => {
  const aviso = { idConcello: 36003, idNivel: 2, idTipoAlerta: 8, tipoAlerta_gl: 'Refacho máximo de vento', tipoalerta_es: 'Racha máxima de viento', dataIni: '2026-12-25T06:00:00', dataFin: '2026-12-25T18:00:00' }
  const json = (...a: object[]) => ({ listaDiaConcellos: [{ dia: 0, listaAvisosConcellos: a }, { dia: 1, listaAvisosConcellos: a }] })
  assert.deepEqual(lerAvisos(json(), 36003), [])
  assert.deepEqual(lerAvisos(json(aviso, { ...aviso, idConcello: 36004 }), 36003), [
    { nivel: 2, tipo: { gl: 'Refacho máximo de vento', es: 'Racha máxima de viento' }, de: '2026-12-25T06:00', ata: '2026-12-25T18:00' },
  ])
  assert.throws(() => lerAvisos(json({ ...aviso, idNivel: 'laranxa' }), 36003))
  assert.throws(() => lerAvisos(json({ ...aviso, dataFin: undefined }), 36003))
  assert.throws(() => lerAvisos(json({ ...aviso, idConcello: undefined }), 36003))
  assert.throws(() => lerAvisos({ erro: 1 }, 36003))
})

test('weather: one request at a time, and an old answer only for a while', async (t) => {
  t.mock.method(console, 'error', () => {})
  let [agora, pedidos, vai] = [1e9, 0, true]
  const pedir = async () => { pedidos++; if (!vai) throw new Error('down'); return pedidos }
  const ler = () => lembrar('proba', 60 * 60_000, pedir, () => agora)
  assert.deepEqual((await Promise.all([ler(), ler(), ler()])).map((x) => x?.valor), [1, 1, 1])
  agora += 21 * 60_000; vai = false
  assert.equal((await ler())?.valor, 1)
  await ler()
  assert.equal(pedidos, 2)
  agora += 40 * 60_000
  assert.equal(await ler(), undefined)
  vai = true; agora += 61_000
  assert.equal((await ler())?.valor, 4)
  assert.equal(local(Date.UTC(2026, 6, 1, 22, 30)), '2026-07-02T00:30')
})
