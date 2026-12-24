// Usage: node design/baiona/logo/build.mjs. Writes the files of the logo next to this one and the board 08-logo.html.
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { GRANDE, PEQUENO, CLARO, ESCURO, ICONA, simbolo, logo, tinta, partes } from './simbolo.mjs'
const sharp = createRequire(import.meta.url)('sharp'), aqui = (f) => new URL(f, import.meta.url)
const F = {
  'logo.svg': logo(CLARO, '#202722'), 'logo-escuro.svg': logo(ESCURO, '#F0F1EC'), 'logo-tinta.svg': logo(tinta('#202722'), '#202722'), 'logo-branco.svg': logo(tinta('#FFFFFF'), '#FFFFFF'),
  'simbolo.svg': simbolo(GRANDE, CLARO), 'simbolo-escuro.svg': simbolo(GRANDE, ESCURO), 'simbolo-tinta.svg': simbolo(GRANDE, tinta('#202722')), 'simbolo-pequeno.svg': simbolo(PEQUENO, CLARO),
  'icona.svg': ICONA,
  'app.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#0F2A30"/><g transform="translate(15.500 17.500)">${partes(GRANDE, ESCURO)}</g></svg>`,
}
for (const [f, s] of Object.entries(F)) writeFileSync(aqui(f), s + '\n')
await Promise.all([180, 512].map((t) => sharp(Buffer.from(F['app.svg']), { density: 72 * t / 96 * 2 }).resize(t, t).png({ compressionLevel: 9 }).toFile(aqui(`app-${t}.png`).pathname)))
const letra = readFileSync(aqui('../ilustracion/letras/archivo.woff2')).toString('base64')
writeFileSync(aqui('../08-logo.html'), readFileSync(aqui('lamina.html'), 'utf8').replace('/* letra */', () => `@font-face{font-family:Archivo;src:url(data:font/woff2;base64,${letra}) format('woff2');font-weight:100 900;font-stretch:62% 125%}`)
  .replace(/<!-- (\w[\w-]*)\.svg -->/g, (_, f) => F[f + '.svg']))
