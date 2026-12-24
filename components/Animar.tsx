'use client'

import { useEffect } from 'react'
import { lim, suave } from '@/lib/paseo'

/** Movement of the home page outside the walk: the header, the layers of the poster, the eyes and the window to the flight. */
export function Animar() {
  useEffect(() => {
    const corte = new AbortController()
    const { signal } = corte
    const quieto = matchMedia('(prefers-reduced-motion: reduce)')
    const q = (s: string) => document.querySelector<HTMLElement>(s)!
    const [barra, titular, fiestra] = [q('.barra'), q('.titular'), q('.fiestra')]
    const capas = [...document.querySelectorAll<HTMLElement>('[data-avance]')]
    const seccions = [...document.querySelectorAll<HTMLElement>('[data-barra]')]
    let [pedido, antes] = [0, scrollY]

    const mover = () => {
      pedido = 0
      const [y, alto] = [scrollY, innerHeight]
      if (Math.abs(y - antes) > 4) {
        barra.classList.toggle('fora', y > antes && y > alto * 0.6)
        antes = y
      }
      const detras = seccions.find((s) => {
        const r = s.getBoundingClientRect()
        return r.top <= 40 && r.bottom > 40
      })
      barra.dataset.ton = detras?.dataset.barra ?? ''
      if (quieto.matches) return
      if (y < alto * 1.1) {
        for (const e of capas) e.style.transform = `translate3d(0,${(y * Number(e.dataset.avance)).toFixed(1)}px,0)`
        titular.style.opacity = String(lim(1.6 - (y / alto) * 2.4))
      }
      const { top, bottom } = fiestra.getBoundingClientRect()
      if (top < alto && bottom > 0) {
        const p = suave((alto - top) / (alto * 0.95))
        fiestra.style.cssText = `--c:${(7 * (1 - p)).toFixed(2)}%;--r:${(20 * (1 - p)).toFixed(1)}px;--z:${(1.16 - 0.16 * p).toFixed(3)}`
      }
    }
    const pedir = () => { pedido ||= requestAnimationFrame(mover) }
    addEventListener('scroll', pedir, { signal, passive: true })
    addEventListener('resize', pedir, { signal })
    pedir()

    // It blinks, and now and then an ear turns. Frames: awake, eyes closed, ear.
    let espera: ReturnType<typeof setTimeout>
    const vivir = () => {
      const pisca = Math.random() < 0.7
      if (!quieto.matches) {
        for (const e of document.querySelectorAll<HTMLElement>('.bicho')) e.style.backgroundPositionX = pisca ? '50%' : '100%'
        for (const e of document.querySelectorAll<HTMLElement>('.bicho-fin')) e.style.backgroundPositionX = pisca ? '100%' : '0%'
      }
      espera = setTimeout(() => {
        for (const e of document.querySelectorAll<HTMLElement>('.bicho, .bicho-fin')) e.style.backgroundPositionX = '0%'
        espera = setTimeout(vivir, 1600 + Math.random() * 3200)
      }, pisca ? 150 : 650)
    }
    espera = setTimeout(vivir, 1600)

    return () => {
      corte.abort()
      clearTimeout(espera)
      cancelAnimationFrame(pedido)
    }
  }, [])
  return null
}
