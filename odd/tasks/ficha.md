# Full route page (issue #10)
Everything needed to decide on a route and get ready for it.

## Specs
- S1: Issue #10: "Accesos, aparcamiento, agua, cobertura, perros, niños y época recomendada".
- S2: Issue #10: "Datos de dureza e historia con su fuente".
- S3: Issue #10: "Enlace al vuelo".
- S4: Issue #10: "Legible sin cargar el mapa 3D".

## Tasks
- [x] T1 · S2, S3, S4 · `rutas/<slug>` is the page, the flight moves to `rutas/<slug>/voo` · parent
- [x] T2 · S1 · Optional `practico` in `ficha.json`, checked by `pnpm ruta`; what is missing shows as not confirmed · parent
- [ ] T3 · S1 · Fill in access, parking, coverage, dogs, children and season for petroglifos

## Log
- L1: The page takes in the content of `rutas/<slug>/dureza` (#9), which no longer exists on its own.
- L2: Nothing in `practico` is guessed. The fountains come from OpenStreetMap and the page says that nobody has checked them.
