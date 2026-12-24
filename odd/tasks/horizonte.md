# The photo at sea and on the horizon (issue #6)
Hide where the PNOA photo ends: green satellite imagery far away, black sea, blurred Portugal.

## Specs
- S1: Issue #6: "El cambio no llama la atención durante el vuelo".
- S2: Issue #6: "No aumenta de forma notable los datos descargados".

## Tasks
- [x] T1 · S1 · `pnpm fondo <slug>`: the far picture and the fill of the gaps, once per route · parent
- [x] T2 · S1, S2 · `lib/foto.ts`: one layer of tiles made from both pictures and the live photo · parent
- [x] T3 · S1, S2 · Before and after along the route, free camera, no network · parent

## Log
- L1: PNOA is a photo from zoom 14 only. Under it, it is satellite imagery with other colours. Off the coast it sends black, and over Portugal a green blur.
- L2: Rejected: the two pictures as map layers. Same look, but the frame rate fell to about half, because every layer is drawn again on every piece of terrain.
- L3: Frames per second in the test browser, without a graphics card: 8.2 and 7.8 before, 8.6 and 8.0 after. On a real phone it is still to be measured (#3).
- L4: Data for two loads and six stops on desktop: 20.8 MB before, 21.2 MB after. The pictures are 263 kB.
- L5: The sea and Portugal in the gaps are a plain colour taken from what is next to them, not a photo.
- L6: A new route needs `pnpm ruta` and then `pnpm fondo`.
