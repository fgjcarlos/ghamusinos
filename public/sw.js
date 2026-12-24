// Shows the routes that somebody chose to save when there is no coverage. It is only installed on saving one,
// and lib/gardar.ts fills the caches. Without a saved copy, everything goes to the network as usual.
const PACIENCIA = 3000

const gardado = (camiño) => caches.match(camiño, { ignoreSearch: true, ignoreVary: true })

addEventListener('install', () => skipWaiting())
addEventListener('activate', (e) => e.waitUntil(clients.claim()))

addEventListener('fetch', (e) => {
  const { request } = e
  const { origin, pathname } = new URL(request.url)
  // Saving asks with `reload`, to get past the saved copy.
  if (request.method !== 'GET' || origin !== location.origin || request.cache === 'reload' || pathname.startsWith('/tempo/')) return
  e.respondWith(request.mode === 'navigate' ? paxina(request, pathname) : peza(request, pathname))
})

/** The files of a saved page never change: a new version has other names. */
const peza = async (request, pathname) => (await gardado(pathname)) ?? fetch(request)

/** The network first, but on a hill it may never answer. */
async function paxina(request, pathname) {
  const copia = await gardado(pathname)
  const rede = fetch(request)
  try {
    if (!copia) return await rede
    const r = await Promise.race([rede, new Promise((_, non) => setTimeout(() => non(new Error('slow')), PACIENCIA))])
    return r.status < 500 ? r : copia
  } catch {
    rede.catch(() => {})
    return copia ?? Response.redirect(`/${pathname.startsWith('/es') ? 'es' : 'gl'}/gardadas?sen-conexion`)
  }
}
