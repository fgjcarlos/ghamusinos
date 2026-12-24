# Downloads (issue #12)
Take the route on a watch or a phone, free and without an account.

## Specs
- S1: Issue #12: "Los cuatro formatos incluyen altitud, y los puntos de interés donde el formato lo permita".
- S2: Issue #12: "El GPX se abre bien en un reloj Garmin y en una app de móvil".
- S3: Issue #12: "Las rutas provisionales no se pueden descargar".
- S4: Issue #12: "El archivo incluye las atribuciones necesarias".

## Tasks
- [x] T1 · S1, S4 · `lib/descargas.ts`: GPX, TCX, KML and GeoJSON, in both languages · parent
- [x] T2 · S3 · No files and a 404 while the route is provisional; the page says why · parent
- [ ] T3 · S2 · Open the GPX on a Garmin watch and in a phone app, once the route is recorded (#4) · user
- [ ] T4 · Decide under which licence others may use the recorded line · user

## Log
- L1: The proposal to offer the provisional line with a warning was dropped: it went against S3.
- L2: On 2026-12-24 the GPX, TCX and KML passed the official schemas (Topografix GPX 1.1, Garmin TCX v2, OGC KML 2.2) with `xmllint`, on a build with the route marked as recorded.
- L3: TCX needs a time at every point: it is our walking time (MIDE), from an invented start. Its places sit on the line and their names have 10 letters at most, so the full name goes in the notes.
