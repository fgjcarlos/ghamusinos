# Cobbled sections and technical difficulty (issue #5)
Old cobbled ways and the difficulty of the ground, section by section.

## Specs
- S1: Issue #5: "Nuevo tipo de tramo «empedrado», visible en el perfil y el panel".
- S2: Issue #5: "Cada tramo admite dificultad técnica con una escala explicada".
- S3: Issue #5: "Un tramo sin evaluar sigue mostrándose como tal".

## Tasks
- [x] T1 · S1 · Type `empedrado` with its colour, cut into stones · parent
- [x] T2 · S2, S3 · Optional `dificultade` and the scale in the open panel · parent
- [x] T3 · S1, S2 · `pnpm ruta` and the tests check `tramos.json` · parent

## Log
- L1: The scale is "desplazamiento" of MIDE, because #9 asks for MIDE for the whole route. FEDME puts old cobbled roads at 3.
- L2: The current route has no cobbled section and no rating: nobody has checked it on the hill (#4). The screens were checked with sample data that is not in the repository.
