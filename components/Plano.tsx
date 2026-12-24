'use client'
import { useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import type { Lingua } from '@/lib/ruta'
import { textosGardar } from '@/lib/textos-gardar'

/** The last one is the real size of the picture on a phone. */
const NIVEIS = [1, 2, 4]

/** The map in a window: drag to move, tap or use the buttons to get closer. `saida`: where the route starts, from 0 to 1. */
export function Plano({ lang, nome, ancho, alto, saida, children }: { lang: Lingua; nome: string; ancho: number; alto: number; saida: [number, number]; children: ReactNode }) {
  const t = textosGardar[lang]
  const xanela = useRef<HTMLDivElement>(null)
  const papel = useRef<HTMLDivElement>(null)
  const centro = useRef<[number, number]>(null)
  const arrastre = useRef<{ x: number; y: number }>(null)
  const movido = useRef(false)
  const posto = useRef<[number, number]>(null)
  const [n, poñer] = useState(0)

  const ir = (novo: number, a?: [number, number]) => {
    const v = xanela.current!
    // The middle of a loop is not on the route: with all of it in sight, go to where it starts.
    if (!a && v.scrollHeight <= v.clientHeight) a = saida
    // Near an edge the place cannot be in the middle. If nobody moved the map since, still aim at it.
    if (!a && posto.current?.[0] === v.scrollLeft && posto.current[1] === v.scrollTop) a = centro.current ?? undefined
    centro.current = a ?? [(v.scrollLeft + v.clientWidth / 2) / v.scrollWidth, (v.scrollTop + v.clientHeight / 2) / v.scrollHeight]
    poñer(novo)
  }
  // What was in the middle stays in the middle.
  useLayoutEffect(() => {
    const v = xanela.current!
    if (!centro.current) return
    v.scrollLeft = centro.current[0] * v.scrollWidth - v.clientWidth / 2
    v.scrollTop = centro.current[1] * v.scrollHeight - v.clientHeight / 2
    posto.current = [v.scrollLeft, v.scrollTop]
  }, [n])

  // Fingers already scroll by themselves.
  const coller = (e: PointerEvent) => {
    movido.current = false
    if (e.pointerType !== 'mouse' || e.button) return
    const v = xanela.current!
    arrastre.current = { x: e.clientX + v.scrollLeft, y: e.clientY + v.scrollTop }
  }
  const mover = (e: PointerEvent) => {
    if (!arrastre.current) return
    const v = xanela.current!
    if (Math.hypot(arrastre.current.x - e.clientX - v.scrollLeft, arrastre.current.y - e.clientY - v.scrollTop) > 3) movido.current = true
    if (movido.current && !v.hasPointerCapture(e.pointerId)) v.setPointerCapture(e.pointerId)
    v.scrollTo(arrastre.current.x - e.clientX, arrastre.current.y - e.clientY)
  }
  const soltar = () => { arrastre.current = null }
  const tocar = (e: MouseEvent) => {
    if (movido.current || n === NIVEIS.length - 1) return
    const p = papel.current!.getBoundingClientRect()
    ir(n + 1, [(e.clientX - p.left) / p.width, (e.clientY - p.top) / p.height])
  }

  return (
    <div className="plano" style={{ '--forma': ancho / alto, '--n': NIVEIS[n] } as CSSProperties}>
      <div className="xanela" ref={xanela} tabIndex={0} role="region" aria-label={t.mapaDe(nome)} onClick={tocar} onPointerDown={coller} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}>
        <div ref={papel} className={n ? 'papel preto' : 'papel'}>{children}</div>
      </div>
      <div className="lupa">
        <button type="button" aria-label={t.achegar} disabled={n === NIVEIS.length - 1} onClick={() => ir(n + 1)}><svg viewBox="0 0 24 24" className="trazo" aria-hidden><path d="M12 5v14M5 12h14" /></svg></button>
        <button type="button" aria-label={t.afastar} disabled={n === 0} onClick={() => ir(n - 1)}><svg viewBox="0 0 24 24" className="trazo" aria-hidden><path d="M5 12h14" /></svg></button>
      </div>
    </div>
  )
}
