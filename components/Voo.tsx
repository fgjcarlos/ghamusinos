'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Forma } from './Forma'
import { Mapa } from './Mapa'
import { Perfil } from './Perfil'
import { NIVEIS, PASO, estado, lonxitude, metrosEquivalentes, minutosAndando, type Lingua, type Modo, type Ruta } from '@/lib/ruta'
import { textos } from '@/lib/textos'

/** Metres of route per second of flight at 1×: about two minutes for 15 km. */
const VELOCIDADE = 130

const reducido = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function Voo({ ruta, lang }: { ruta: Ruta; lang: Lingua }) {
  const t = textos[lang]
  const fin = lonxitude(ruta)
  const [d, setD] = useState(0)
  const [voando, setVoando] = useState(false)
  const [seguindo, setSeguindo] = useState(false)
  const [rapidez, setRapidez] = useState(1)
  const [modo, setModo] = useState<Modo>('andar')
  const [ritmo, setRitmo] = useState(6)
  const [aberto, setAberto] = useState(false)
  const [pechada, setPechada] = useState<string>()

  useEffect(() => {
    if (!voando) return
    let antes = performance.now()
    let id = requestAnimationFrame(function paso(agora) {
      const dt = Math.min(Math.max(agora - antes, 0), 100) / 1000
      antes = agora
      setD((x) => {
        // Slow down around history points so there is time to read the card.
        const cerca = Math.min(...ruta.puntos.filter((p) => p.tipo === 'historia').map((p) => Math.abs(p.d - x)))
        const freo = 0.2 + 0.8 * Math.min(1, Math.max(0, (cerca - 150) / 150))
        return Math.min(fin, x + VELOCIDADE * rapidez * freo * dt)
      })
      id = requestAnimationFrame(paso)
    })
    return () => cancelAnimationFrame(id)
  }, [voando, rapidez, ruta, fin])

  if (voando && d >= fin) setVoando(false)

  const equivalentes = useMemo(() => metrosEquivalentes(ruta.mostras), [ruta])
  const s = estado(ruta, d)
  const minutos = (x: number) => {
    const m = ruta.mostras[Math.round(x / PASO)]
    return modo === 'andar' ? minutosAndando(x, m[3], m[4]) : (equivalentes[Math.round(x / PASO)] / 1000) * ritmo
  }

  // Chrome has no Galician number data and falls back to English; Spanish uses the same format.
  const num = (v: number, dec = 0) =>
    new Intl.NumberFormat('es', { minimumFractionDigits: dec, maximumFractionDigits: dec }).format(v)
  const km = (m: number) => `${num(m / 1000, 1)} km`
  const horas = (min: number) => `${Math.floor(Math.round(min) / 60)} h ${String(Math.round(min) % 60).padStart(2, '0')} min`

  // With reduced motion the camera stays on the overview and only the marker moves.
  const mover = (x: number) => {
    setD(x)
    setSeguindo(!reducido())
  }
  const alternar = () => {
    if (voando) return setVoando(false)
    if (d >= fin) setD(0)
    setSeguindo(!reducido())
    setVoando(true)
  }
  const accion = voando ? t.pausa : d >= fin ? t.repetir : d > 0 ? t.seguir : t.voar

  const ir = (x: number) => {
    setVoando(false)
    setPechada(undefined)
    mover(x)
  }
  // Without history nearby there is nothing to keep closed.
  if (!s.preto && pechada) setPechada(undefined)
  const sitio = s.preto?.id === pechada ? undefined : s.preto

  // Shortcuts for the whole page; a focused control keeps its own keys.
  const teclas = useRef<(e: KeyboardEvent) => void>(null)
  useEffect(() => {
    teclas.current = (e) => {
      if (e.key === 'Escape') setPechada(s.preto?.id)
      if (e.target !== document.body || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === ' ') alternar()
      else if (e.key === 'ArrowRight') mover(Math.min(fin, d + 200))
      else if (e.key === 'ArrowLeft') mover(Math.max(0, d - 200))
      else return
      e.preventDefault()
    }
  })
  useEffect(() => {
    const escoitar = (e: KeyboardEvent) => teclas.current?.(e)
    addEventListener('keydown', escoitar)
    return () => removeEventListener('keydown', escoitar)
  }, [])

  // The card and the map credits sit on top of the panel, whatever its height.
  const panel = useRef<HTMLElement>(null)
  const tarxeta = useRef<HTMLElement>(null)
  useEffect(() => {
    const o = new ResizeObserver(() => document.documentElement.style.setProperty('--alto', `${panel.current?.offsetHeight ?? 0}px`))
    o.observe(panel.current!)
    return () => o.disconnect()
  }, [])
  const tapado = useCallback(() => {
    const movil = innerWidth <= 760
    const ficha = tarxeta.current?.offsetHeight ?? 0
    return { abaixo: (panel.current?.offsetHeight ?? 0) + (movil ? ficha : 0), esquerda: !movil && ficha ? 200 : 0 }
  }, [])

  const pendente = `${s.pendente > 0.5 ? '+' : s.pendente < -0.5 ? '−' : ''}${num(Math.abs(s.pendente))} %`
  const metros = (m: number) => (m < 1000 ? `${num(m)} m` : km(m))
  const datos: [string, string][] = [
    [t.altitude, `${num(s.altitude)} m`],
    [t.pendente, pendente],
    [t.subido, `${num(s.sobe)} m`],
    [t.porSubir, `${num(s.porSubir)} m`],
    [t.baixado, `${num(s.baixa)} m`],
    [t.auga, s.auga ? metros(s.auga.d - d) : t.senAuga],
    [t.quedan, horas(minutos(fin) - minutos(d))],
    [t.tecnica, s.dificultade ? `${s.dificultade} ${t.de5}` : t.senAvaliar],
  ]

  return (
    <main className="voo">
      <Mapa ruta={ruta} lang={lang} t={t} d={d} seguindo={seguindo} voando={voando} tapado={tapado} onSoltar={() => { setSeguindo(false); setVoando(false) }} />
      <div className="veo" />

      <header className="cima">
        <span className="redondo"><img src="/marca/simbolo-escuro.svg" alt="ghamusinos" width="34" height="34" /></span>
        <h1>
          {ruta.nome[lang]}
          <small>Baiona{ruta.provisional && ` · ${t.provisional.toLowerCase()}`}</small>
        </h1>
        <nav className="par" aria-label={t.idioma}>
          {(['gl', 'es'] as const).map((l) => (
            <a key={l} href={`/${l}/rutas/${ruta.slug}`} lang={l} hrefLang={l} aria-label={l === 'gl' ? 'Galego' : 'Castellano'} aria-current={l === lang ? 'page' : undefined}>
              {l.toUpperCase()}
            </a>
          ))}
        </nav>
      </header>
      <Forma ruta={ruta} d={d} />

      <div aria-live="polite">
        {sitio && (
          <article className="tarxeta" key={sitio.id} ref={tarxeta}>
            {sitio.imaxe && <img src={`/rutas/${ruta.slug}/${sitio.id}.webp`} alt="" width="784" height="356" />}
            <button type="button" className="redondo pechar" aria-label={t.pechar} onClick={() => setPechada(sitio.id)}>
              <svg viewBox="0 0 24 24" className="trazo" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
            <div>
              <h2>{sitio.nome[lang]}</h2>
              <p>{sitio.texto![lang]}</p>
              <p className="orixe">{t.estados[sitio.estado!]} · <a href={sitio.fonte!.url}>{sitio.fonte!.nome}</a></p>
            </div>
          </article>
        )}
      </div>

      <section className="panel" ref={panel} aria-label={t.datos}>
        <div className="fila">
          <button type="button" className="voar" aria-label={accion} title={accion} onClick={alternar}>
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
              <path d={voando ? 'M7 4.5h3.2v15H7ZM13.8 4.5H17v15h-3.2Z' : 'M7 4.3c0-1 1-1.5 1.8-1l11 7c.8.5.8 1.6 0 2.1l-11 7c-.8.5-1.8 0-1.8-1Z'} />
            </svg>
          </button>
          <div className="onde">
            <p className="km">{num(d / 1000, 1)}<small> / {km(fin)}</small></p>
            <p className="chan"><i className={s.tramo} />{t.tramos[s.tramo]}</p>
          </div>
          <Perfil ruta={ruta} lang={lang} d={d} etiqueta={t.perfil} valor={`${km(d)}, ${num(s.altitude)} m`} onMover={(x) => { setPechada(undefined); mover(x) }} onIr={ir} />
          <dl className="rapido">
            <div><dt>{t.altitude}</dt><dd>{num(s.altitude)} m</dd></div>
            <div><dt>{t.pendente}</dt><dd>{pendente}</dd></div>
          </dl>
          <div className="botons">
            <button type="button" className="pastilla" aria-label={`${t.velocidade}: ${rapidez}×`} onClick={() => setRapidez(rapidez === 4 ? 1 : rapidez * 2)}>{rapidez}×</button>
            <button type="button" className="pastilla" aria-label={t.mais} aria-expanded={aberto} aria-controls="mais" onClick={() => setAberto(!aberto)}>
              <svg viewBox="0 0 24 24" className="trazo" aria-hidden><path d="M5 15l7-7 7 7" /></svg>
            </button>
          </div>
        </div>

        <div id="mais" className={aberto ? 'mais aberto' : 'mais'}>
          <div>
            <dl>{datos.map(([nome, valor]) => <div key={nome}><dt>{nome}</dt><dd>{valor}</dd></div>)}</dl>
            <details className="escala">
              <summary>{t.escala}</summary>
              <ol>
                {NIVEIS.map((n) => <li key={n} aria-current={n === s.dificultade || undefined}>{t.niveis[n]}</li>)}
              </ol>
              <p>{t.escalaDetalle}</p>
            </details>
            <div className="tempo">
              <fieldset className="par">
                <legend className="oculto">{t.modo}</legend>
                {(['andar', 'correr'] as const).map((m) => (
                  <label key={m}>
                    <input type="radio" name="modo" checked={modo === m} onChange={() => setModo(m)} />
                    {t[m]}
                  </label>
                ))}
              </fieldset>
              {modo === 'correr' && (
                <label className="ritmo">
                  <span className="oculto">{t.ritmo}</span>
                  <output>{Math.floor(ritmo)}:{String((ritmo % 1) * 60).padStart(2, '0')} min/km</output>
                  <input type="range" min={3.5} max={9} step={0.25} value={ritmo} onChange={(e) => setRitmo(Number(e.target.value))} />
                </label>
              )}
              <p className="creditos">
                {ruta.provisional && <><b>{t.provisional}.</b> {t.provisionalDetalle} </>}
                {t.creditos}
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
