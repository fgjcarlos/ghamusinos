// Usage: node design/baiona/build.mjs [name...]. Inlines the kit into src/<name>.html and writes design/baiona/<name>.html.
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
const dir = new URL('./', import.meta.url)
const nomes = process.argv.length > 2 ? process.argv.slice(2) : readdirSync(new URL('src/', dir)).map((f) => f.replace('.html', ''))
for (const nome of nomes) {
  const html = readFileSync(new URL(`src/${nome}.html`, dir), 'utf8').replace(/<!-- kit: ([\w -]+) -->/g, (_, pezas) =>
    pezas.trim().split(' ').map((p) => `<script>\n${readFileSync(new URL(`kit/${p}.js`, dir), 'utf8')}</script>`).join('\n'))
  if (nome.includes('cartel')) { // one copy per palette, until the user picks one
    for (const [cor, tintas] of Object.entries(JSON.parse(readFileSync(new URL('paletas.json', dir), 'utf8'))))
      writeFileSync(new URL(`${nome}-${cor}.html`, dir), html.replace(/#([0-9a-f]{6})\b/gi, (t, h) => (tintas[h.toUpperCase()] ? `#${tintas[h.toUpperCase()]}` : t)).replace(/(05-cartel-portada|06-cartel-voo)\.html/g, `$1-${cor}.html`))
  } else writeFileSync(new URL(`${nome}.html`, dir), html)
  console.log(`${nome}.html ${Math.round(html.length / 1024)} KB`)
}
// The realistic map is loaded as modules over http; its data comes from real/preparar.mjs.
mkdirSync(new URL('mapa/', dir), { recursive: true })
for (const f of ['real.js', 'escena-real.js']) copyFileSync(new URL(`kit/${f}`, dir), new URL(`mapa/${f}`, dir))
for (const f of ['three.module.js', 'three.core.js']) copyFileSync(new URL(`../../node_modules/three/build/${f}`, dir), new URL(`mapa/${f}`, dir))
