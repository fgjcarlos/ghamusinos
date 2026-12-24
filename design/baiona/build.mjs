// Usage: node design/baiona/build.mjs [name...]. Inlines the kit into src/<name>.html and writes design/baiona/<name>.html.
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { GRANDE, ICONA_URI, simbolo, tinta } from './logo/simbolo.mjs'
const dir = new URL('./', import.meta.url)
const nomes = process.argv.length > 2 ? process.argv.slice(2) : readdirSync(new URL('src/', dir)).map((f) => f.replace('.html', ''))
for (const nome of nomes) {
  const html = readFileSync(new URL(`src/${nome}.html`, dir), 'utf8').replace(/<!-- kit: ([\w -]+) -->/g, (_, pezas) =>
    pezas.trim().split(' ').map((p) => `<script>\n${readFileSync(new URL(`kit/${p}.js`, dir), 'utf8')}</script>`).join('\n'))
    .replace('/* fonte */', () => `@font-face{font-family:Mona;src:url(data:font/woff2;base64,${readFileSync(new URL('kit/mona.woff2', dir)).toString('base64')}) format('woff2');font-weight:400 750;font-stretch:85% 115%;font-display:block}`)
    .replace('/* icona */', ICONA_URI).replace('<!-- simbolo -->', simbolo(GRANDE, tinta('#202722')))
    .replace('/* letra */', () => `@font-face{font-family:Archivo;src:url(data:font/woff2;base64,${readFileSync(new URL('ilustracion/letras/archivo.woff2', dir)).toString('base64')}) format('woff2');font-weight:100 900;font-stretch:62% 125%;font-display:block}`)
  writeFileSync(new URL(`${nome}.html`, dir), html)
  console.log(`${nome}.html ${Math.round(html.length / 1024)} KB`)
}
// The realistic map is loaded as modules over http; its data comes from real/preparar.mjs.
mkdirSync(new URL('mapa/', dir), { recursive: true })
for (const f of ['real.js', 'escena-real.js']) copyFileSync(new URL(`kit/${f}`, dir), new URL(`mapa/${f}`, dir))
for (const f of ['three.module.js', 'three.core.js']) copyFileSync(new URL(`../../node_modules/three/build/${f}`, dir), new URL(`mapa/${f}`, dir))
