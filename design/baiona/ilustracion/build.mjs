// Usage: node design/baiona/ilustracion/build.mjs. Writes design/baiona/07-cartel-ilustrado.html with fonts and data inside; its pictures are in img/ilus (render.mjs lamina).
import { readFileSync, writeFileSync } from 'node:fs'
import { GRANDE, ICONA_URI, simbolo } from '../logo/simbolo.mjs'
const le = (f, e) => readFileSync(new URL(f, import.meta.url), e), fonte = (f) => `data:font/woff2;base64,${le(`letras/${f}.woff2`).toString('base64')}`
const html = le('portada.html', 'utf8').replace(/url\(letras\/(\w+)\.woff2\)/g, (_, f) => `url(${fonte(f)})`)
  .replace('/* icona */', ICONA_URI).replace('<!-- simbolo -->', simbolo(GRANDE, { pel: 'var(--pel)', corno: 'var(--corno)', nariz: 'var(--nariz)' }, ' aria-hidden="true"'))
  .replace('/* datos */', () => ['../kit/datos.js', '../kit/ruta.js', 'perfil.js'].map((f) => le(f, 'utf8')).join('\n'))
writeFileSync(new URL('../07-cartel-ilustrado.html', import.meta.url), html); console.log(Math.round(html.length / 1024) + ' KB')
