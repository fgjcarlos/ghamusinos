# Home page and search engines (issue #15)
Make people want to go to the hills, and let Google find us.

## Specs
- S1: Issue #15: "Portada en gallego y castellano que lleva a una ruta en un clic".
- S2: Issue #15: "Título, descripción e imagen propios al compartir cada ruta".
- S3: Issue #15: "Mapa del sitio y versiones de idioma enlazadas".

## Tasks
- [x] T1 · S1 · Approved home (`design/baiona/07-cartel-ilustrado.html`) in the app, `/` goes to `/gl` · parent
- [x] T2 · S2 · `lib/meta.ts` and one picture per route and language, painted during the build · parent
- [x] T3 · S3 · `sitemap.xml`, `robots.txt`, canonical address and `hreflang` · parent

## Log
- L1: #11 (list with filters) is not needed yet: there is one route, and the home leads straight to it.
- L2: The walk keeps the heights it was painted with (`data/portada/perfil.json`), so a new track does not move the ground under the pictures.
- L3: The pictures of the walk load on the first scroll. Before, they added 2 MB to the first load.
- L4: Links for search engines point to the public domain. They work once the app is there (#17).
