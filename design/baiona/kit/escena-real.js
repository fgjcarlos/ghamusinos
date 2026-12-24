// Glue between a board and the realistic map: loading, camera, labels, marker, quality and render loop.
import { Real, plano } from './real.js'
export { plano }

const REDUCIDO = matchMedia('(prefers-reduced-motion: reduce)').matches
const G = Math.PI / 180
const mix = (a, b, t) => a + (b - a) * t
const mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t))
const suave = (x) => { x = Math.min(Math.max(x, 0), 1); return x * x * (3 - 2 * x) }

/** Camera at `dist` from the target, looking towards compass heading `rumbo` and down `picado` degrees. */
export function orbita(alvo, rumbo, picado, dist) {
  const h = Math.cos(picado * G) * dist
  return [alvo[0] - Math.sin(rumbo * G) * h, alvo[1] + Math.sin(picado * G) * dist, alvo[2] + Math.cos(rumbo * G) * h]
}

/**
 * o.canvas, o.datos (DATOS), o.movil, o.cor (route colour), o.virxe (statue triangles), o.simple (relief and photo only)
 * o.camara(real, t, dt) -> { cam, alvo, lente: [x, y] }
 * o.etiquetas: container; o.marca: element that follows the walker; o.d() -> route distance
 * o.libre(x, y) -> false where a panel covers the map; o.hora() -> time of day
 * o.avance(0..1), o.pronto(real), o.fallo(error)
 */
export async function montarReal(o) {
  let real
  try {
    real = new Real(o.canvas, { movil: o.movil, simple: o.simple })
    await real.cargar(o.avance)
  } catch (e) { console.warn('realistic map unavailable:', e.message); o.fallo?.(e); return null }
  const D = o.datos
  if (o.cor) real.cinta.uCor.value.set(o.cor)
  if (o.virxe) { const p = D.puntos.find((q) => q.id === 'virxe-da-rocha'), [x, z] = real.local(p.x, p.y); real.peza(o.virxe, x, z, 15, -Math.PI / 2) } // the real statue is 15 m tall and looks at the sea

  // Labels
  const etis = [
    ...D.lugares.map((l) => ({ ...l, alto: 26 })),
    ...D.cimas.map((c) => ({ ...c, cima: true, alto: 10 })),
    ...D.puntos.filter((p) => p.tipo === 'historia').map((p) => ({ ...p, nome: p.nome.gl, historia: true, alto: p.id === 'virxe-da-rocha' ? 22 : 14 })),
  ].map((e) => {
    const [x, z] = real.local(e.x, e.y), el = document.createElement('span')
    el.className = `eti${e.cima ? ' cima' : ''}${e.historia ? ' historia' : ''}`
    el.textContent = e.nome
    if (e.cima) el.append(Object.assign(document.createElement('small'), { textContent: ` ${e.alt} m` }))
    el.style.display = 'none'
    o.etiquetas.append(el)
    return { ...e, el, p: [x, Math.max(real.chan(x, z), 0) + e.alto, z] }
  }).sort((a, b) => (b.historia ? 1 : 0) - (a.historia ? 1 : 0))
  function etiquetar() {
    const c = real.camara.position, caixas = []
    if (o.marca) {
      const [x, y, z] = real.punto(o.d()), s = real.proxectar(x, y + 2, z)
      const ve = s.diante && s.x > -30 && s.x < real.ancho + 30 && s.y > -30 && s.y < real.alto + 40
      o.marca.style.display = ve ? '' : 'none'
      if (ve) { o.marca.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`; caixas.push([s.x - 34, s.y - 64, 68, 74]) }
    }
    for (const e of etis) {
      const l = Math.hypot(e.p[0] - c.x, e.p[1] - c.y, e.p[2] - c.z)
      const s = real.proxectar(...e.p), w = (e.w ??= e.nome.length * 7.4 + (e.cima ? 60 : 18))
      let ve = s.diante && !s.tapado && l < (e.historia ? 2600 : 12000) && s.x > w / 2 && s.x < real.ancho - w / 2 && s.y > 34 && s.y < real.alto - 4 && (o.libre?.(s.x, s.y, w) ?? true)
      if (ve) { const r = [s.x - w / 2, s.y - 28, w, 30]; ve = !caixas.some((q) => r[0] < q[0] + q[2] && q[0] < r[0] + r[2] && r[1] < q[1] + q[3] && q[1] < r[1] + r[3]); if (ve) caixas.push(r) }
      e.el.style.display = ve ? '' : 'none'
      if (ve) e.el.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,-100%)`
    }
  }

  // Loop: full speed while something moves, half speed for the water alone, nothing when hidden or off screen.
  let visible = true, precisa = true, antes = performance.now(), ultimoCadro = 0, chave = '', lentos = 0, media = 16, quieto = 0, hora = NaN
  const t0 = antes
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; precisa = true }).observe(o.canvas)
  new ResizeObserver(() => { real.tamano(); precisa = true }).observe(o.canvas)
  function cadro(agora) {
    requestAnimationFrame(cadro)
    if (document.hidden || !visible) { antes = agora; return }
    const dt = Math.min(Math.max((agora - antes) / 1000, 0), 0.25), bruto = agora - antes
    antes = agora
    const v = o.camara(real, (agora - t0) / 1000, dt), h = o.hora?.() ?? 12.5
    if (Math.abs(h - hora) > 0.02 || hora !== hora) { real.hora((hora = h)); precisa = true }
    const k = [...v.cam, ...v.alvo, ...(v.lente ?? []), o.d?.() ?? 0].map((n) => n.toFixed(2)).join()
    const move = k !== chave
    chave = k
    quieto = move ? 0 : quieto + dt
    if (!move && !precisa && !real.sucia && !(real._cola > 0) && (REDUCIDO || quieto > 25 || agora - ultimoCadro < 60)) return
    ultimoCadro = agora; precisa = false
    real.u.uFeito.value = o.feito?.() ?? o.d?.() ?? 0
    real.lente(...(v.lente ?? [0, 0]))
    real.mirar(v.cam, v.alvo)
    real.render(REDUCIDO ? 3 : (agora - t0) / 1000)
    etiquetar()
    // Slow device: fewer pixels first, then fewer trees.
    if (move && bruto < 400) {
      media = media * 0.95 + bruto * 0.05
      lentos = media > 30 ? lentos + 1 : 0
      if (lentos > 50) { lentos = 0; media = 16; real.aforrar() }
    }
  }
  o.pronto?.(real)
  requestAnimationFrame(cadro)
  return real
}

/** Chase camera for the flights, with drag to look around. Returns the function `montarReal` wants. */
export function perseguir({ canvas, datos, d, voando, lente }) {
  const xiro = { rumbo: 0, picado: 0, zoom: 1 }
  let id = null, px = 0, py = 0, cam = null, alvo = null, dAntes = null
  canvas.addEventListener('pointerdown', (e) => { id = e.pointerId; px = e.clientX; py = e.clientY; canvas.setPointerCapture(id) })
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return
    xiro.rumbo -= (e.clientX - px) * 0.25; xiro.picado = Math.min(Math.max(xiro.picado + (e.clientY - py) * 0.15, -18), 45)
    px = e.clientX; py = e.clientY
  })
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => (id = null))
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); xiro.zoom = Math.min(Math.max(xiro.zoom * Math.exp(e.deltaY * 0.001), 0.5), 6) }, { passive: false })
  const historia = datos.puntos.filter((p) => p.tipo === 'historia')
  return (real, t, dt) => {
    const x = d(), fin = (datos.ruta.liña.length - 1) * datos.ruta.paso
    const a = real.punto(Math.max(0, Math.min(x, fin - 300) - 140), real.liso), b = real.punto(Math.min(fin, x + 380), real.liso)
    const rumbo = Math.atan2(b[0] - a[0], -(b[2] - a[2])) / G
    const p = real.punto(x, real.liso), preto = historia.find((h) => Math.abs(h.d - x) < 170)
    if (voando() && id === null) { const k = 1 - Math.exp(-dt / 1.5); xiro.rumbo -= xiro.rumbo * k; xiro.picado -= xiro.picado * k }
    const alto = Math.max(p[1], 0)
    let A = [p[0] + Math.sin(rumbo * G) * 70, alto + 12, p[2] - Math.cos(rumbo * G) * 70]
    let C = orbita(A, rumbo + xiro.rumbo, Math.max(30 + xiro.picado, 9), 470 * xiro.zoom)
    if (preto) { // close in and go around the place while the walker passes
      const q = suave((170 - Math.abs(preto.d - x)) / 110), [hx, hz] = real.local(preto.x, preto.y), H = [hx, real.chan(hx, hz) + (preto.id === 'virxe-da-rocha' ? 9 : 4), hz]
      const v = preto.id === 'virxe-da-rocha' ? 330 : rumbo // the statue stands with the sea behind it
      A = mix3(A, H, q); C = mix3(C, orbita(H, v + ((x - preto.d) / 170) * 45 + xiro.rumbo, Math.max(24 + xiro.picado, 9), (preto.id === 'virxe-da-rocha' ? 150 : 210) * xiro.zoom), q)
    }
    if (dAntes === null || Math.abs(x - dAntes) > 400 || REDUCIDO) cam = alvo = null // long jumps cut
    dAntes = x
    const k = 1 - Math.exp(-dt / 0.45)
    cam = cam ? mix3(cam, C, k) : C; alvo = alvo ? mix3(alvo, A, k) : A
    return { cam, alvo, lente: lente?.(!!preto) }
  }
}
