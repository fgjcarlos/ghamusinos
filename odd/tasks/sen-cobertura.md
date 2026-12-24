# Use without coverage (issue #31)
Coverage in A Groba is not a given: a route has to open without it.

## Specs
- S1: Issue #31: "Ficha, perfil, puntos y mapa ligero disponibles tras guardar la ruta".
- S2: Issue #31: "Las licencias de los mapas guardados lo permiten".
- S3: Issue #31: "Se ve qué rutas están guardadas y cuánto ocupan".

## Tasks
- [x] T1 · S1, S2 · Topographic map of the route in one picture, on its page · parent
- [x] T2 · S1 · Save the page, the safety advice and the map; open them without network · parent
- [x] T3 · S3 · `gardadas`: list, size, delete · parent
- [ ] T4 · S1 · Try it on a phone in airplane mode, over HTTPS

## Log
- L1: The map is IGN's MTN: "CC BY 4.0 ign.es" and "no se aplican condiciones" in the capabilities of its WMTS, read on 2026-12-24. Better than the aerial photo to find a path, and smaller.
- L2: The flight is not saved: it needs the photo and the relief from other servers, many megabytes.
- L3: Nothing is installed until somebody saves a route, and deleting the last one leaves nothing behind.
- L4: Checked: network off, hanging, cut halfway through saving, and server down.
- L5: Safari may delete the data of a site not used for a while, so the page asks to try it before going.
