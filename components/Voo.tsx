'use client'

import { useEffect, useMemo, useState } from 'react'
import { Mapa } from './Mapa'
import { Perfil } from './Perfil'
import { PASO, estado, lonxitude, metrosEquivalentes, minutosAndando, type Lingua, type Modo, type Ruta } from '@/lib/ruta'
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

  return (
    <main className="voo">
      <section className="mapa" aria-label={t.mapa}>
        <Mapa ruta={ruta} lang={lang} t={t} d={d} seguindo={seguindo} voando={voando} onSoltar={() => { setSeguindo(false); setVoando(false) }} />
        {s.preto && (
          <article className="ficha" key={s.preto.id}>
            <h2>{s.preto.nome[lang]}</h2>
            <p>{s.preto.texto![lang]}</p>
            <p className="orixe">
              {t.estados[s.preto.estado!]}. {t.fonte}: <a href={s.preto.fonte!.url}>{s.preto.fonte!.nome}</a>
            </p>
          </article>
        )}
      </section>

      <section className="mando">
        <button type="button" className="voar" onClick={alternar}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d={voando ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4l13 8-13 8z'} />
          </svg>
          {accion}
        </button>
        <Perfil ruta={ruta} d={d} etiqueta={t.perfil} valor={`${km(d)}, ${num(s.altitude)} m`} onMover={mover} />
        <fieldset className="opcions rapidez">
          <legend className="oculto">{t.velocidade}</legend>
          {[1, 2, 4].map((v) => (
            <label key={v}>
              <input type="radio" name="rapidez" checked={rapidez === v} onChange={() => setRapidez(v)} />
              {v}×
            </label>
          ))}
        </fieldset>
      </section>

      <aside className="datos" aria-label={t.datos}>
        <header>
          <nav>
            <b>Ghamusinos</b>
            {(['gl', 'es'] as const).map((l) => (
              <a key={l} href={`/${l}/rutas/${ruta.slug}`} lang={l} aria-current={l === lang ? 'page' : undefined}>
                {l === 'gl' ? 'Galego' : 'Castellano'}
              </a>
            ))}
          </nav>
          <h1>{ruta.nome[lang]}</h1>
        </header>

        <dl className="vivo">
          <div className="principal">
            <dt>{t.distancia}</dt>
            <dd>{num(d / 1000, 1)} <small>{t.de} {km(fin)}</small></dd>
          </div>
          <div><dt>{t.altitude}</dt><dd>{num(s.altitude)} <small>m</small></dd></div>
          <div><dt>{t.pendente}</dt><dd>{num(s.pendente)} <small>%</small></dd></div>
          <div><dt>{t.subido}</dt><dd>{num(s.sobe)} <small>m</small></dd></div>
          <div><dt>{t.porSubir}</dt><dd>{num(s.porSubir)} <small>m</small></dd></div>
        </dl>

        <dl className="lista">
          <div><dt>{t.terreo}</dt><dd><i className={`mostra ${s.tramo}`} />{t.tramos[s.tramo]}</dd></div>
          <div><dt>{t.tecnica}</dt><dd>{t.senAvaliar}</dd></div>
          <div><dt>{t.baixado}</dt><dd>{num(s.baixa)} m</dd></div>
          <div><dt>{t.auga}</dt><dd>{s.auga ? `${t.en} ${km(s.auga.d - d)}` : t.senAuga}</dd></div>
          <div><dt>{t.tempo}</dt><dd>{horas(minutos(d))} {t.de} {horas(minutos(fin))}</dd></div>
        </dl>

        <fieldset className="opcions">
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
            <span>{t.ritmo}</span>
            <output>{Math.floor(ritmo)}:{String((ritmo % 1) * 60).padStart(2, '0')} min/km</output>
            <input type="range" min={3.5} max={9} step={0.25} value={ritmo} onChange={(e) => setRitmo(Number(e.target.value))} />
          </label>
        )}

        <h2>{t.historia}</h2>
        <ul>
          {ruta.puntos.filter((p) => p.tipo === 'historia').map((p) => (
            <li key={p.id}>
              <button type="button" aria-current={s.preto?.id === p.id || undefined} onClick={() => { setVoando(false); mover(p.d) }}>
                {p.nome[lang]} <span>km {num(p.d / 1000, 1)}</span>
              </button>
            </li>
          ))}
        </ul>

        {ruta.provisional && <p className="provisional"><b>{t.provisional}.</b> {t.provisionalDetalle}</p>}
      </aside>
    </main>
  )
}
