# Safety, privacy and licences (issue #16)
A site that sends people to the hills has to be clear about the risks.

## Specs
- S1: Issue #16: "Aviso de seguridad: tiempo, batidas, incendios y emergencias 112".
- S2: Issue #16: "Aviso legal y política de privacidad".
- S3: Issue #16: "Atribuciones de PNOA, Mapterhorn y OpenStreetMap".

## Tasks
- [x] T1 · S1 · `seguridade`, linked from every page and from "Antes de ir" of each route · parent
- [x] T2 · S2 · `legal` and `privacidade` · parent
- [ ] T3 · S2 · Name and contact in `data/titular.json`, from the user
- [x] T4 · S3 · `creditos`, with the sources Mapterhorn uses here · parent
- [x] T5 · User, 2026-12-24 · Not an official route, no insurance, everybody answers for themselves: `legal`, `seguridade`, home, every route and its flight · parent
- [x] T6 · User, 2026-12-24 · `coidado`: litter, wildlife, plants, heritage and neighbours · parent

## Log
- L1: Safety advice comes from 112 Galicia, Xunta, AEMET and the hunting law, with links, read on 2026-12-24. No public map of hunts was found, and the page says so.
- L2: Checked in the browser: no cookies or storage; only the flight contacts others (ign.es and mapterhorn.com).
- L3: For #17: the server must keep no access log, or the privacy page has to change. The same goes for any proxy in front.
