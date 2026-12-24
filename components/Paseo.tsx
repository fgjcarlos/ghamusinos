'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import perfil from '@/data/portada/perfil.json'
import { num } from '@/lib/formato'
import { entre, lim, suave, xeometria } from '@/lib/paseo'
import { tramoEn, type Lingua, type Tramo } from '@/lib/ruta'
import { textos } from '@/lib/textos'

const CEOS: [number, string][] = [[9, 'ceo-mana'], [12.5, 'ceo-dia'], [16.2, 'ceo-tarde'], [18.9, 'ceo-solpor']]
const SOL: [number, number][] = [[9, 0], [12.5, 1], [16, 0], [18.6, 2]]
const ALTURA_SOL: [number, number][] = [[9, 290], [13, 400], [16.5, 290], [19.2, 74]]
/** Where the walk rests: [metre, units before it on a wide and on a tall screen, scroll to get there, scroll it stays]. One per story. */
const PARADAS = [[0, 0, 0, 0, 0.5], [820, 250, 145, 0.95, 0.62], [8430, 100, 66, 2.3, 0.5], [11020, 228, 110, 1.25, 0.62], [14610, 240, 165, 1.6, 0.62]]

const X = 1000
const liña = perfil.altitudes.map((a, i) => `${((i / (perfil.altitudes.length - 1)) * X).toFixed(1)},${(48 - (a / Math.max(...perfil.altitudes)) * 44).toFixed(1)}`).join(' ')

/** The walk along the drawn profile, moved by scrolling. `children` are its stories, in the order of PARADAS. */
export function Paseo({ lang, tramos, etiqueta, children }: { lang: Lingua; tramos: Tramo[]; etiqueta: string; children: ReactNode }) {
  const raiz = useRef<HTMLElement>(null)
  useEffect(() => {
    // Without movement the stories are read one after another, with no walk.
    const quieto = matchMedia('(prefers-reduced-motion: reduce)')
    let parar = quieto.matches ? undefined : pasear(raiz.current!, lang, tramos)
    const cambiar = () => {
      parar?.()
      parar = quieto.matches ? undefined : pasear(raiz.current!, lang, tramos)
    }
    quieto.addEventListener('change', cambiar)
    return () => {
      quieto.removeEventListener('change', cambiar)
      parar?.()
    }
  }, [lang, tramos])
  return (
    <section className="paseo" id="paseo" aria-label={etiqueta} ref={raiz}>
      <div className="fixo">
        <canvas aria-hidden />
        {children}
        <div className="marcador" aria-hidden>
          <p className="feitos"><span>0,0</span><small>km</small></p>
          <svg viewBox={`0 0 ${X} 50`} preserveAspectRatio="none"><polyline points={liña} /><polyline className="feito" points={liña} /></svg>
          <p className="agora"><b /><span /></p>
        </div>
      </div>
    </section>
  )
}

/** Starts the walk and returns how to stop it. */
function pasear(raiz: HTMLElement, lang: Lingua, tramos: Tramo[]) {
  const G = xeometria(perfil)
  const q = <T extends Element>(s: string) => raiz.querySelector<T>(s)!
  const canvas = q<HTMLCanvasElement>('canvas')
  const c = canvas.getContext('2d', { alpha: false })
  if (!c) return
  const contos = [...raiz.querySelectorAll<HTMLElement>('.conto')]
  const [feitos, altitude, chan, feito] = [q('.feitos span'), q('.agora b'), q('.agora span'), q<SVGElement>('.feito')]
  const vertical = matchMedia('(max-aspect-ratio: 4/5)')
  const corte = new AbortController()
  const { signal } = corte

  // Pictures painted beforehand; the ground comes in pieces, asked for as they get near.
  const imaxes = new Map<string, HTMLImageElement | null>()
  let pintado = NaN
  const cargar = (nome: string) => {
    if (imaxes.has(nome)) return
    imaxes.set(nome, null)
    const i = new Image()
    i.src = `/portada/${nome}.webp`
    i.decode().then(() => { imaxes.set(nome, i); pintado = NaN }, () => setTimeout(() => imaxes.delete(nome), 3000))
  }
  function pedir(x: number, h: number) {
    const i = Math.floor((x - G.x0) / G.w)
    const v = W / 2 / G.w + 1
    for (let k = Math.max(0, Math.floor(i - v)); k <= Math.min(G.pezas.length - 1, i + v + 1); k++) cargar(`chan-${k}`)
    for (const f of G.fondo) {
      for (let k = 0; k < f.n; k++) {
        const a = f.x + (k * f.w) / f.n - x * f.f
        if (a > 2200 || a + f.w / f.n < -1800) continue
        cargar(`${f.nome}-${k}`)
        if (h > 14.5 && f.solpor.includes(k)) cargar(`${f.nome}-${k}s`)
      }
    }
    const [a, b] = entre(CEOS, h)
    for (const n of [a, b, 'anda', 'sol', 'brillo-dia']) cargar(n)
    if (h > 15) cargar('brillo-solpor')
  }

  let [W, H, dpr, calidade] = [0, 0, 1, 1]
  const medir = () => {
    W = canvas.clientWidth
    H = canvas.clientHeight
    dpr = Math.min(devicePixelRatio || 1, 2) * calidade
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
    pintado = NaN
  }

  function pintar(c: CanvasRenderingContext2D, wx: number, h: number, fase: number, anda: boolean, dir: number, pisca: boolean) {
    const alto = vertical.matches
    const baixo = alto && H < 700
    const k = Math.max(H / 900, W / 2100) * (baixo ? 0.66 : 1)
    const ax = W * (alto ? 0.36 : 0.54)
    const cam = G.solo(wx)
    const base = H * (baixo ? 0.72 : 0.68)
    const mar = H * (0.53 + 0.05 * lim(-cam / 840))
    const pon = (n: string, x: number, y: number, w: number, a: number, opacidade = 1) => {
      const i = imaxes.get(n)
      if (!i || !opacidade || x >= W || x + w <= 0) return
      c.globalAlpha = opacidade
      c.drawImage(i, x, y, w, a)
      c.globalAlpha = 1
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0)

    const [ceoA, ceoB, ceoT] = entre(CEOS, h)
    if (!imaxes.get(ceoA)) {
      c.fillStyle = '#c4ddd3'
      c.fillRect(0, 0, W, H)
    }
    const s = Math.max(k * 0.95, W / 1640, mar / 638)
    const ceo = [W * 0.76 - 1250 * s, mar - 640 * s, 2000 * s, 1300 * s] as const
    if (ceoT < 1 || !imaxes.get(ceoB)) pon(ceoA, ...ceo)
    pon(ceoB, ...ceo, ceoT)

    // The sun and its path on the water.
    const p = lim((h - 9) / 10.2)
    const sx = W * ((alto ? 0.58 : 0.64) + 0.24 * p)
    const [a0, a1, at] = entre(ALTURA_SOL, h)
    const sy = mar - (a0 + (a1 - a0) * at) * k * (alto ? 0.52 : 1)
    const r = 160 * k * (alto ? 0.86 : 1)
    const [s0, s1, st] = entre(SOL, h)
    const sol = imaxes.get('sol')
    if (sol) {
      for (const [i, o] of [[s0, 1], [s1, st]]) {
        c.globalAlpha = o
        c.drawImage(sol, i * 512, 0, 512, 512, sx - r, sy - r, r * 2, r * 2)
      }
      c.globalAlpha = 1
    }
    const solpor = lim((h - 16) / 2)
    pon('brillo-dia', sx - 620 * k, mar, 1240 * k, 330 * k, 1 - solpor)
    pon('brillo-solpor', sx - 620 * k, mar, 1240 * k, 330 * k, solpor)

    for (const f of G.fondo) {
      const w = f.w / f.n
      for (let i = 0; i < f.n; i++) {
        const caixa = [ax + (f.x + i * w - wx * f.f) * k, mar + f.y * k, w * k + 0.6, f.h * k] as const
        pon(`${f.nome}-${i}`, ...caixa)
        pon(`${f.nome}-${i}s`, ...caixa, lim((h - 15.8) / 2.6))
      }
    }

    const solo = (x: number) => base + (G.solo((x - ax) / k + wx) - cam) * k
    G.pezas.forEach((l, i) => {
      const x = Math.round((ax + (l.x - wx) * k) * dpr) / dpr
      const y = base + (l.y - cam) * k
      const w = G.w * k + 0.6
      if (x > W || x + w < 0) return
      const im = imaxes.get(`chan-${i}`)
      if (im) {
        const fondo = y + l.h * k
        c.drawImage(im, x, y, w, l.h * k)
        // On a tall screen the last rows of the picture go on to the bottom.
        if (fondo < H) c.drawImage(im, 0, im.height - 60, im.width, 60, x, fondo - 1, w, H - fondo + 2)
      } else {
        c.fillStyle = '#2f5f55'
        c.beginPath()
        c.moveTo(x, H)
        for (let u = x; u < x + w + 8; u += 8) c.lineTo(Math.min(u, x + w), solo(Math.min(u, x + w)))
        c.lineTo(x + w, H)
        c.fill()
      }
    })

    // The path: gorse where you have been.
    const via = (a: number, b: number, cor: string, w: number, o: number) => {
      c.beginPath()
      for (let x = a; x < b + 6; x += 6) c.lineTo(Math.min(x, b), solo(Math.min(x, b)) + o * k)
      c.strokeStyle = cor
      c.lineWidth = w * k
      c.lineCap = c.lineJoin = 'round'
      c.stroke()
    }
    const x0 = Math.max(-10, ax - wx * k)
    via(ax, Math.min(W + 10, ax + (G.largo - wx) * k), 'rgba(255,246,226,.75)', 3, 6)
    via(x0, ax, 'rgba(120,70,20,.35)', 8, 8)
    via(x0, ax, '#f0b934', 6.5, 6)

    const bicho = imaxes.get('anda')
    if (!bicho) return
    const f = anda ? Math.floor(fase * 16) % 16 : pisca ? 17 : 16
    const e = 0.66 * k
    const inclina = Math.atan2(G.solo(wx + 40) - G.solo(wx - 40), 80)
    c.save()
    c.translate(ax, base + 6 * k)
    c.fillStyle = 'rgba(15,42,48,.28)'
    c.beginPath()
    c.ellipse(-6 * k * dir, 1.5 * k, 44 * k, 4.6 * k, inclina, 0, 7)
    c.fill()
    c.rotate(inclina * 0.75)
    c.scale(-dir * e, e)
    c.drawImage(bicho, (f % 6) * 400, Math.floor(f / 6) * 384, 400, 384, -138, -235, 250, 240)
    c.restore()
  }

  // From scroll to place: it rests at each story and moves on in between.
  let pasos: [number, number][] = []
  let centros: [number, number, number][] = []
  const trazar = () => {
    const r: [number, number][] = [[0, 0]]
    let u = 0
    const brutos = PARADAS.map(([d, ancho, alto, vai, fica], i) => {
      const x = i ? G.xDe(d) - (vertical.matches ? alto : ancho) : 0
      u += vai
      if (i) r.push([u, x - 16])
      const de = i ? u - 0.12 : -1
      u += fica
      r.push([u, x + (i ? 16 : 0)])
      return [de, u]
    })
    u += 0.8
    r.push([u, G.largo])
    pasos = r.map(([a, x]) => [a / u, x])
    centros = brutos.map(([a, b]) => [a / u, b / u, 0.1 / u])
  }
  const xDeP = (p: number) => {
    const [a, b, t] = entre(pasos, p)
    return a + (b - a) * t
  }

  let [xs, fase, dir, quieto, pAntes, media, lentos, piscaba, antes, id] = [0, 0, 1, 9, -1, 0.016, 0, false, 0, 0]
  const cadro = (ms: number) => {
    id = requestAnimationFrame(cadro)
    const dt = lim((ms - antes) / 1000, 0, 0.2)
    antes = ms
    const { top, height } = raiz.getBoundingClientRect()
    const p = lim(-top / Math.max(1, height - innerHeight))
    const alvo = xDeP(p)
    const v = (Math.abs(alvo - xs) > 3000 || Math.abs(alvo - xs) < 0.08 ? alvo : xs + (alvo - xs) * (1 - Math.exp(-dt / 0.14))) - xs
    xs += v
    if (Math.abs(v) > 0.18) {
      dir = v > 0 ? 1 : -1
      quieto = 0
    } else quieto += dt
    fase += Math.min(Math.abs(v) * 0.027, 0.055)

    // A device that cannot keep up gets fewer pixels, never a jerky walk.
    if (!quieto && dt < 0.19) {
      media += (dt - media) * 0.06
      lentos = media > 0.027 ? lentos + 1 : 0
      if (lentos > 40 && calidade > 0.5) {
        calidade *= 0.75
        lentos = 0
        media = 0.016
        medir()
      }
    }

    const d = lim(G.dX(xs), 0, G.fin)
    const h = G.hora(d)
    pedir(xs, h)
    if (p !== pAntes) {
      contos.forEach((e, i) => {
        const [a, b, m] = centros[i]
        const o = suave((p - a) / m) * (1 - suave((p - b) / m))
        e.style.opacity = o.toFixed(3)
        e.style.transform = `translateY(${((1 - o) * 16).toFixed(1)}px)`
        e.classList.toggle('activo', o > 0.6)
      })
      pAntes = p
    }

    const pisca = (ms / 1000) % 3.9 > 3.75
    const anda = quieto < 0.12
    if (pintado === xs && !anda && pisca === piscaba && quieto > 0.3) return
    pintado = xs
    piscaba = pisca
    pintar(c, xs, h, fase, anda, dir, pisca)
    feitos.textContent = num(d / 1000, 1)
    altitude.textContent = `${num(G.alt(d))} m`
    chan.textContent = textos[lang].tramos[tramoEn(tramos, d).tipo]
    feito.style.clipPath = `inset(-10px ${100 - (d / G.fin) * 100}% -10px 0)`
  }

  medir()
  trazar()
  addEventListener('resize', medir, { signal })
  vertical.addEventListener('change', () => { trazar(); pAntes = -1 }, { signal })
  // Links inside a story bring the walk to it, for keyboard users.
  raiz.addEventListener('focusin', (e) => {
    const i = contos.indexOf((e.target as Element).closest<HTMLElement>('.conto')!)
    if (i < 0 || contos[i].classList.contains('activo')) return
    const [a, b, m] = centros[i]
    scrollTo({ top: raiz.offsetTop + ((a + b + m) / 2) * (raiz.offsetHeight - innerHeight), behavior: 'instant' })
  }, { signal })
  // It only works while it shows, and its pictures are not asked for until the first scroll: they weigh several MB.
  const vista = new IntersectionObserver(([e]) => {
    cancelAnimationFrame(id)
    if (e.isIntersecting) id = requestAnimationFrame(cadro)
  }, { rootMargin: '-1px 0px' })
  vista.observe(raiz)

  return () => {
    corte.abort()
    vista.disconnect()
    cancelAnimationFrame(id)
    for (const e of contos) {
      e.removeAttribute('style')
      e.classList.remove('activo')
    }
  }
}
