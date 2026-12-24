// Usage: node design/baiona/shot.mjs <board file or http URL> <out dir> [--size 390x844] [--reduced] [--nogl] [--wait 2500] [--eval 'js'] [--full] [--scroll px]
// Prints page errors, horizontal overflow and frame time. Needs playwright-core and Chromium (PLAYWRIGHT_CORE, CHROME).
import { createRequire } from 'node:module'
import { basename, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { mkdirSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE)
const [board, out, ...resto] = process.argv.slice(2)
const op = (n) => { const i = resto.indexOf(`--${n}`); return i < 0 ? null : (resto[i + 1] ?? true) }
const [width, height] = (op('size') || '1440x900').split('x').map(Number)
const b = await chromium.launch({ executablePath: process.env.CHROME, args: op('nogl') ? ['--disable-gpu', '--disable-3d-apis'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width, height }, isMobile: width < 700, hasTouch: width < 700, deviceScaleFactor: 1, reducedMotion: op('reduced') ? 'reduce' : 'no-preference' })
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 300)))
p.on('pageerror', (e) => console.log('PAGEERROR', e.message))
p.on('request', (r) => /^https?:/.test(r.url()) && !r.url().startsWith('http://127.0.0.1') && console.log('EXTERNAL', r.url()))
await p.goto(/^http/.test(board) ? board : pathToFileURL(resolve(board)).href)
if (op('scroll')) await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), Number(op('scroll')))
if (op('eval')) console.log('eval:', JSON.stringify(await p.evaluate(op('eval'))))
await p.waitForTimeout(Number(op('wait') || 2500))
console.log(await p.evaluate(() => ({ overflow: document.documentElement.scrollWidth - innerWidth, alto: document.documentElement.scrollHeight })))
mkdirSync(out, { recursive: true })
const f = `${out}/${basename(board, '.html')}-${width}${op('nogl') ? '-nogl' : ''}${op('reduced') ? '-reduced' : ''}${op('tag') ? `-${op('tag')}` : ''}.png`
await p.screenshot({ path: f, fullPage: !!op('full'), timeout: 60000 })
console.log(f)
await b.close()
