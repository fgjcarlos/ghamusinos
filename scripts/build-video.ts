// Usage: node scripts/build-video.ts <slug> <gl|es> <out.mp4> [from] [to]      seconds, to try a piece
// The flight as a vertical video. It is drawn frame by frame in headless Chromium, so it is smooth on any computer.
// Needs ffmpeg, playwright-core and Chromium: PLAYWRIGHT_CORE, CHROME.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { createRequire, stripTypeScriptTypes } from 'node:module'
import { extname, join, normalize } from 'node:path'

const FPS = 30
const [slug, lang, saida, de = '0', ata] = process.argv.slice(2)
if (!slug || !['gl', 'es'].includes(lang) || !saida) throw new Error('Usage: node scripts/build-video.ts <slug> <gl|es> <out.mp4> [from] [to]')
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE ?? 'playwright-core')
const raiz = join(import.meta.dirname, '..')
const lerJson = async (f: string) => JSON.parse(await readFile(join(raiz, 'data/rutas', slug, f), 'utf8'))
const ruta = { ...await lerJson('ruta.json'), fondo: await lerJson('fondo.json') }

const TIPOS: Record<string, string> = { '.html': 'text/html', '.css': 'text/css', '.mjs': 'text/javascript', '.ts': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' }
const servidor = createServer(async (req, res) => {
  const camiño = normalize(decodeURIComponent(new URL(req.url!, 'http://x').pathname))
  if (camiño === '/ruta.json') return res.end(JSON.stringify({ ruta, lang }))
  const ficheiro = camiño === '/' ? 'scripts/video/index.html'
    : camiño === '/letra.woff2' ? 'design/baiona/ilustracion/letras/archivo.woff2'
    : camiño.startsWith('/maplibre/') ? camiño.replace('/maplibre/', 'node_modules/maplibre-gl/dist/')
    : /^\/(lib|scripts\/video)\//.test(camiño) ? camiño : `public${camiño}`
  try {
    const corpo = await readFile(join(raiz, ficheiro))
    res.setHeader('Content-Type', TIPOS[extname(ficheiro)] ?? 'application/octet-stream')
    res.end(ficheiro.endsWith('.ts') ? stripTypeScriptTypes(corpo.toString()) : corpo)
  } catch {
    res.writeHead(404).end()
  }
}).listen(0, '127.0.0.1')
await once(servidor, 'listening')
const { port } = servidor.address() as { port: number }

const navegador = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
try {
  // One page: drawing without a graphics card already uses every core.
  const p = await navegador.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 })
  const fallos: string[] = []
  p.on('pageerror', (e: Error) => fallos.push(e.message))
  p.on('console', (x: { type(): string; text(): string }) => x.type() === 'error' && fallos.push(x.text()))
  await p.goto(`http://127.0.0.1:${port}/`)
  await p.waitForFunction('window.segundos || window.fallo', undefined, { timeout: 60000 }).catch(() => fallos.push('The page was not ready in a minute'))
  const fallo = await p.evaluate('window.fallo')
  if (fallo || fallos.length) throw new Error([fallo, ...fallos].filter(Boolean).join('\n'))
  const primeiro = Math.round(Number(de) * FPS)
  const ultimo = Math.round(Number(ata ?? await p.evaluate('segundos')) * FPS)

  const ffmpeg = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-profile:v', 'high',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', saida], { stdio: ['pipe', 'inherit', 'inherit'] })
  const remate = once(ffmpeg, 'close')
  const t0 = Date.now()
  for (let i = primeiro; i < ultimo; i++) {
    await p.evaluate(`cadro(${i / FPS})`)
    const imaxe = await p.screenshot({ type: 'jpeg', quality: 95 })
    // A hole in the photo would stay in the video for ever.
    if (fallos.length) throw new Error(fallos.join('\n'))
    if (!ffmpeg.stdin.write(imaxe)) await once(ffmpeg.stdin, 'drain')
    if ((i + 1) % (5 * FPS) === 0) console.log(`${(i + 1) / FPS} s of video, ${Math.round((Date.now() - t0) / 1000)} s of work`)
  }
  ffmpeg.stdin.end()
  const [codigo] = await remate
  if (codigo) throw new Error(`ffmpeg: ${codigo}`)
} finally {
  await navegador.close()
  servidor.close()
}
