# How hard a route is (issue #9)
Comparable figures for walkers and runners, with the method explained.

## Specs
- S1: Issue #9: "Senderismo: valoración MIDE y tiempo".
- S2: Issue #9: "Trail: km-esfuerzo, porcentaje corrible, subidas clave y puntos de escape".
- S3: Issue #9: "El tiempo corriendo tiene en cuenta el terreno y se contrasta con al menos una salida real".
- S4: Issue #9: "Una página explica cómo se calcula cada dato".

## Tasks
- [x] T1 · S1, S2 · `lib/dureza.ts` with tests · parent
- [x] T2 · S1, S2 · Page `rutas/<slug>/dureza`, linked from the flight · parent
- [x] T3 · S4 · Page `como-medimos` · parent
- [x] T4 · S3 · Ground in the running time · parent
- [ ] T5 · S1 · Rate `medio`, `itinerario` and every section on the hill (#4)
- [ ] T6 · S3 · Compare the running time with a recorded run and calibrate `FREO`

## Log
- L1: Ways out are the sections on a street or road, from `tramos.json`. Nobody has checked coverage or access for a car.
- L2: `desprazamento` takes the hardest section and stays unrated until every section has a rating.
- L3: The runnable limits (15 % up, 25 % down) and the ground factors are our own, and the page says so.
- L4: The full route page (#10) can take in the content of `dureza`.
