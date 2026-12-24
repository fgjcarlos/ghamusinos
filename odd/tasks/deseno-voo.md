# Design of the flight (issue #8)
Bring the chosen direction (#7) to the flight screen of the app: colours, type and reusable pieces.

## Specs
- S1: Issue #8: "El vuelo usa el nuevo diseño en escritorio y móvil".
- S2: Issue #8: "Contraste AA, uso con teclado y movimiento reducido comprobados".
- S3: Issue #8: "Las reglas quedan documentadas para las siguientes pantallas".

## Tasks
- [x] T1 · S1 · Full-screen map, one panel, drawn cards, logo · parent
- [x] T2 · S2 · Checks in desktop and mobile browser · parent
- [x] T3 · S3 · `design/sistema.md` · parent

## Log
- L1 (user, verbatim): "Listo, PR mergeada, podemos continuar, un apunte, el tema de los usuarios lo vamos a dejar de momento." (accounts, #22 and what depends on it, on hold)
- L2: The map engine stays MapLibre with live PNOA and Mapterhorn tiles. The boards use another one with prepared data for one route only; changing it is a separate decision.
- L3: Total time, "Subido" and the rest of the live data moved to the part of the panel that opens. Kilometre, terrain and profile are always visible; altitude and slope too, from 1181 px.
- L4: Fixed on the way: the warning for a map that does not load disappeared by itself.
- L5: Known, not part of this: black or green patches of the photo at sea and on the horizon (#6), frame rate on a real phone (#3).
