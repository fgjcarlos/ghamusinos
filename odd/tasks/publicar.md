# On the domain (issue #17)
From the private network to the internet, without losing anything on the way.

## Specs
- S1: Issue #17: "Decidido el destino de la app antigua, con copia de sus datos antes de apagarla".
- S2: Issue #17: "La web responde por HTTPS en el dominio".
- S3: Issue #17: "Un despliegue fallido vuelve solo a la versión anterior".
- S4: Issue #17: "Aviso automático si la web se cae".
- S5: User, 2026-12-24: the domain is not touched for now.

## Tasks
- [x] T1 · S3 · `scripts/deploy.sh` checks the new version and goes back if it does not answer · parent
- [x] T2 · S4 · `vixiar.yml`: watch from outside the server and tell through an issue · parent
- [ ] T3 · S1 · What to do with the old app · user
- [ ] T4 · S2 · The move, below · user says when
- [ ] T6 · S2 · Own 404 page, in both languages · parent
- [ ] T5 · S4 · Set the variable `SITIO` after the move, and try it once · parent

## The move
1. `data/titular.json` filled in, and the route recorded or its warning accepted.
2. Copy of the old app kept outside the server. Copy of the proxy's settings.
3. The proxy sends the domain to the new server instead of the old one. No access log, or the privacy page changes.
4. Check from outside: HTTPS, both languages, flight, saving offline, the picture of a shared link, `sitemap.xml`.
5. If anything fails, put the proxy's settings back: the old app stays on until everything is right.
6. Old addresses: whoever saved one gets a 404. Today it is the plain English page of Next.js; it needs its own, with a way home.

## Log
- L1: T1 was tried on 2026-12-24 on a separate service: first version broken, crash at start, files missing, broken unit, good deploy and going back by hand.
- L2: The watcher does not use the server's own alarms: they fall with it.
- L3: The script of the watcher was run with a fake `gh`: up, down, still down and back. The real job runs only once it is in `main`.
