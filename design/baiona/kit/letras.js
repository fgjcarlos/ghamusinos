// Display lettering as SVG outlines, so boards need no web fonts.
// <h1 data-letras="anybody">Texto</h1> or escribir(el, 'Texto', { fonte: 'anybody', fixa: true }).
// Size follows font-size, colour follows color. `fixa` gives every digit the same width (live numbers).
function escribir(el, texto, { fonte = el.dataset.letras, fixa = 'fixa' in el.dataset } = {}) {
  texto = String(texto)
  if (el._letras === texto) return
  el._letras = texto
  const F = LETRAS[fonte]
  const alto = F.asc + F.desc
  const ancho = Math.max(...[...'0123456789'].map((c) => F.g[c][0]))
  const palabras = texto.split(/\s+/).map((p) => {
    let x = 0, d = '', antes = ''
    for (const c of p) {
      const g = F.g[c] ?? F.g[c.normalize('NFD')[0]]
      if (!g) continue
      if (!fixa) x += F.kern[antes + c] ?? 0
      const celda = fixa && c >= '0' && c <= '9' ? ancho : g[0]
      if (g[1]) d += `<path transform="translate(${x + (celda - g[0]) / 2} ${F.asc})" d="${g[1]}"/>`
      x += celda
      antes = c
    }
    return `<svg viewBox="0 0 ${x} ${alto}" style="height:${alto / 1000}em;width:${x / 1000}em;fill:currentColor;overflow:visible;vertical-align:baseline;margin-bottom:${-F.desc / 1000}em">${d}</svg>`
  })
  el.innerHTML = `<span style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)"></span><span aria-hidden="true">${palabras.join(' ')}</span>`
  el.firstChild.textContent = texto
}
document.querySelectorAll('[data-letras]').forEach((el) => escribir(el, el.textContent.trim()))
