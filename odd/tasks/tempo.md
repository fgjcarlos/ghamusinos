# Weather of the route (issue #32)
Look at the sky before going, without leaving the route page.

## Specs
- S1: Issue #32: "Previsión en la salida y en el punto más alto".
- S2: Issue #32: "Previsión de una fuente oficial, con hora de actualización".
- S3: Issue #32: "Avisos meteorológicos destacados".
- S4: Issue #32: "Si la fuente falla, la ficha sigue funcionando".

## Tasks
- [x] T1 · S1, S2 · AEMET's hourly forecast of the municipality, by mornings and afternoons, and an estimate for the top · parent
- [x] T2 · S3 · MeteoGalicia's warnings by municipality, over the forecast · parent
- [x] T3 · S4 · Old answers for a while, then a plain message. Checked with both sources down · parent
- [ ] T4 · S3 · See a real warning on the page: there was none in Galicia on 2026-12-24

## Log
- L1: Both sources are open and need no key. MeteoGalicia's forecast has no time of update, AEMET's does.
- L2: Forecast for the exact point of the top needs a free key of MeteoSIX (MeteoGalicia). Meanwhile, 0.65 °C less every 100 m, said on the page. Wind and fog up there are not estimated.
- L3: The server asks, not the browser: nobody else learns who is reading, and the privacy page stays true.
- L4: A warning that cannot be read counts as "could not check", never as "no warnings".
