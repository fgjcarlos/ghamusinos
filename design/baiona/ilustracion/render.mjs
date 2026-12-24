// Usage: node render.mjs cadrado <out dir> [scale=2]   the square illustration, as ilustracion.png
//        node render.mjs lamina <out dir>              every layer and sprite of 07-cartel-ilustrado.html, as WebP
// Paints in headless Chromium. Needs playwright-core and Chromium: PLAYWRIGHT_CORE, CHROME.
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
const require = createRequire(import.meta.url), { chromium } = require(process.env.PLAYWRIGHT_CORE), sharp = require('sharp')
const [modo, out, escala = '2'] = process.argv.slice(2)
const codigo = ['../kit/datos.js', '../kit/ruta.js', 'pincel.js', 'escena.js', 'perfil.js', 'andar.js'].map((f) => readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n') + ';window.EVAL=(s)=>eval(s)'
mkdirSync(out, { recursive: true })
const b = await chromium.launch({ executablePath: process.env.CHROME })
async function pintar(expr) { // expr leaves a canvas; returns a PNG buffer
  const p = await b.newPage(); p.on('pageerror', (e) => console.log('PAGEERROR', e.message))
  await p.setContent('<body></body>'); await p.addScriptTag({ content: codigo })
  const url = await p.evaluate((s) => EVAL(s).toDataURL(), expr); await p.close()
  return Buffer.from(url.split(',')[1], 'base64')
}
const medidas = async () => { const p = await b.newPage(); await p.setContent('<body></body>'); await p.addScriptTag({ content: codigo }); const m = await p.evaluate(() => EVAL('({ TN, MEDIO, LONXE, XF, FITOS, L: LAXES.map((l) => l.h) })')); console.log(JSON.stringify(m)); await p.close(); return m }
const webp = async (nome, expr, q = 74) => { const i = await sharp(await pintar(expr)).webp({ quality: q, alphaQuality: 90, effort: 5 }).toFile(`${out}/${nome}.webp`); console.log(nome, i.width, i.height, Math.round(i.size / 1024) + ' KB') }
const caixa = (E, x0, y0, x1, y1, corpo) => `(() => { E = ${E}; const l = lenzo(${(x1 - x0) * E}, ${(y1 - y0) * E}), c = l.getContext('2d'); c.scale(E, E); c.translate(${-x0}, ${-y0}); ${corpo}; return l })()`
if (modo === 'cadrado') {
  writeFileSync(`${out}/ilustracion.png`, await pintar(`(() => { E = ${escala}; const [l, c] = tela(); c.setTransform(1, 0, 0, 1, 0, 0); for (const n of Object.keys(CAPAS)) c.drawImage(pintarCapa(n, false), 0, 0); const [t, k] = tela(); luz(k); c.drawImage(t, 0, 0); return l })()`))
} else {
  const t = []
  for (const [v, e] of [['ancho', 1.2], ['alto', 1.2]]) for (const n of ['ceo', 'monte', 'lomas', 'chan', 'rocha']) t.push([`${v}-${n}`, `(() => { V = VISTAS.${v}; E = ${e}; return pintarCapa('${n}') })()`])
  t.push(['barco-barro', caixa(2.4, -100, -170, 110, 90, 'barco(c, 0, 0, 100, {})')], ['barco-azul', caixa(2.4, -110, -170, 100, 90, "barco(c, 0, 0, 100, { e: -1, casco: '#3C7F88' })")])
  t.push(['bicho', caixa(2, 0, 0, 720, 250, "[{}, { parp: 1 }, { orella: -0.22 }].forEach((p, i) => ghamusino(c, 110 + i * 240, 244, 1, p))"), 88])
  t.push(['anda', caixa(1.6, 0, 0, 1500, 720, "for (let i = 0; i < 18; i++) { c.save(); c.translate(120 + (i % 6) * 250, 234 + Math.floor(i / 6) * 240); if (i < 16) ghamusinoAnda(c, i / 16); else ghamusinoAnda(c, null, { parp: i - 16 }); c.restore() }"), 86])
  const { TN, MEDIO, LONXE } = await medidas()
  for (let i = 0; i < TN; i++) t.push([`chan-${i}`, `(() => { E = 1.5; const L = LAXES[${i}], l = lenzo(TW * E, L.h * E), c = l.getContext('2d'); c.scale(E, E); c.translate(-L.x0, -L.y0); chanPaseo(c, L.x0, L.x0 + TW); luzHoras(c, L.x0, L.x0 + TW, (x) => horaDe(dX(x))); return l })()`, 70])
  // the hills behind are seen for a long while, so they come twice: by day and at dusk (only the last ones)
  const serra = (nome, S, E, fn, desde) => { for (const noite of [0, 1]) for (let i = noite ? desde : 0; i < S.n; i++) t.push([`${nome}-${i}${noite ? 's' : ''}`, `(() => { E = ${E}; const l = lenzo(${S.w * E}, ${S.h * E}), c = l.getContext('2d'); c.scale(E, E); c.translate(${-S.x0}, ${-S.y0}); ${fn}(c); ${noite ? 'luzHoras(c, 0, 1, () => 18.9);' : ''} const q = lenzo(l.width / ${S.n}, l.height); q.getContext('2d').drawImage(l, ${-i} * l.width / ${S.n}, 0); return q })()`, 70]) }
  serra('medio', MEDIO, 1.1, 'medioPaseo', 2); serra('lonxe', LONXE, 0.9, 'lonxePaseo', 0)
  for (const n of ['mañá', 'día', 'tarde', 'solpor']) t.push([`ceo-${n.normalize('NFD').replace(/[^a-z]/g, '')}`, caixa(1, 0, 0, 2000, 1300, `ceoPaseo(c, '${n}')`), 72])
  t.push(['sol', caixa(1.6, -160, -160, 800, 160, 'for (let i = 0; i < 3; i++) { c.save(); c.translate(i * 320, 0); solPaseo(c, i); c.restore() }'), 84])
  t.push(['brillo-dia', caixa(1, -620, -10, 620, 320, "brilloPaseo(c, '#FFF6DC')")], ['brillo-solpor', caixa(1, -620, -10, 620, 320, "brilloPaseo(c, '#FFC48A')")])
  t.push(['peche-ancho', caixa(1.4, 0, 0, 1800, 1000, 'peche(c, 1800, 1000, 640, 1270, 210); pecheTerra(c, 1800, 1000, [1270, 800])')], ['peche-alto', caixa(1.2, 0, 0, 900, 1948, 'peche(c, 900, 1948, 1330, 480, 230); pecheTerra(c, 900, 1948, [480, 1520])')])
  t.push(['peche-bicho', caixa(3, 0, 0, 500, 240, 'for (let i = 0; i < 2; i++) { c.save(); c.translate(120 + i * 250, 234); ghamusinoAnda(c, null, { parp: i }); c.restore() }'), 84])
  for (const n of ['virxe', 'lameiros', 'trindade', 'antonio', 'cosme', 'pinta']) t.push([`mini-${n}`, caixa(1.5, 0, 0, 784, 356, `mini(c, '${n}')`), 78])
  const só = process.argv[4]; const lista = só ? t.filter(([n]) => new RegExp(só).test(n)) : t
  for (let i = 0; i < lista.length; i += 4) await Promise.all(lista.slice(i, i + 4).map((a) => webp(...a)))
}
await b.close()
