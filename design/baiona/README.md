# Baiona boards

Three directions for the home and the flight. Edit `src/*.html`, then run `node design/baiona/build.mjs [name]`; it inlines `kit/` and writes the self-contained boards next to this file. Never edit the built files by hand.

Kit parts: `datos` and `ruta` (route), `gl`, `letras*` (display type as outlines), `modelos` (3D pieces, see `modelos/`), `gravado` (prints those pieces as flat inks), `real` (realistic 3D map, on three.js), `escena-real` (loading, camera, labels and loop around it), and one file per direction.

## Realistic map

The three flights and the Maqueta home use the real hill (user request, round 2: "buscaba algo realista"). Its data is not in git; build it once (about 60 MB of downloads, 48 MB of output in `mapa/`):

```sh
node design/baiona/real/coller.mjs <cache folder>
node design/baiona/real/preparar.mjs <cache folder> design/baiona/mapa
node design/baiona/build.mjs
```

Boards that use it must be served over http (modules and `fetch` do not work from `file://`).

| Data | Source | Notes |
| --- | --- | --- |
| Elevation | Mapterhorn | 3.5 m grid near the route, 57 m to the horizon |
| Photo | PNOA 2023, Xunta de Galicia service, CC-BY 4.0 scne.es | up to 0.22 m per pixel at the history points |
| Building outlines and floors | Cadastre INSPIRE service | roofs keep their own photo; walls and windows are invented |
| Object heights | Xunta de Galicia, lidar 2009-10, nine classes | buildings; trees that were already there |
| Trees | placed where the 2023 photo is wooded | positions and species are approximate |

The IGN published a 0.5 m surface model of Galicia (MDS50cm V1, December 2026). It would give real tree shapes, but its download asks for a human check, so someone has to fetch it by hand.

`shot.mjs` takes screenshots of a board.

## Rules for every board

- One HTML file. No third-party URLs, fonts, images or requests; the only requests allowed are the realistic map's own files in `mapa/`. Include kit parts with `<!-- kit: datos ruta gl letras-anybody letras -->` before your own `<script>`.
- UI text in Galician (reintegrated spellings are wrong: use the RAG norm). Code, comments and class names free, comments in English.
- Responsive in the same file: 1440x900 and 390x844 must both look designed, not squeezed. No horizontal overflow at 360 px. Touch targets at least 44 px.
- Semantic landmarks, one `h1`, real `button`/`a`/`input`, visible focus in the direction's own style, AA contrast (4.5:1 text, 3:1 large text and control boundaries), live values not announced on every frame.
- `prefers-reduced-motion: reduce`: no intro, no camera travel, no loops; everything readable and usable at once.
- WebGL null context: designed fallback with the same content, never an empty box. Pause rendering when `document.hidden` or the canvas is off screen; render on demand when nothing moves.
- Performance: aim at 60 fps on a mid-range phone. Cap pixel ratio at 2 (1.5 on phones for heavy scenes), no per-frame allocations of big arrays, no shader with more than ~20 texture reads per fragment.
- Icons: authored inline SVG in one stroke style per direction. No emoji and no Unicode glyphs as icons.
- Banned: small uppercase label above a heading, gradient text, glass blur as decoration, one-sided coloured borders on boxes, icon+heading+text card grids, big-number-with-small-label rows as page structure, everything in rounded cards, zero-offset glows, cream paper + serif + terracotta, near-black + one neon accent, monospace as a costume.
- Display text and live numbers use `letras.js` outlines; body text uses the direction's system font stack.
- Quality bar: something people would show to a friend. Detail in the illustration, authored timing (ease-out, 200-900 ms, one main moment per screen), no filler.

## Truth

Only real data from `kit/datos.js`. Never invent distances, ratings, users, counts or testimonials. Only one route exists; the others are names without figures, labelled "En preparación": Paseo do Monte Boi, Virxe da Rocha, Baredo e Silleiro, Groba e Mougás. The track is provisional: every place that shows the route as usable carries "Trazado provisional" and, once per page, "Calculado sobre camiños de OpenStreetMap, sen comprobar no monte. Non o uses para orientarte." Technical difficulty is "Sen avaliar". History texts, status and source come from `DATOS.puntos` (keep the source link text; links may be real `href`s). Attribution in the footer of each page: terreo Mapterhorn, camiños © OpenStreetMap, ortofoto PNOA CC-BY 4.0 scne.es when shown.

## Brand idea (shared)

A gamusino is the animal nobody has ever seen: the prank is to send someone to hunt one. "Gh" is the gheada, how people talk on this coast. The site sends you to the hills to look for ghamusinos; what you find is the hill. Voice: short, dry, warm, with retranca; never motivational-poster, never tourist-brochure. Examples: "Saímos á caza de ghamusinos.", "Aínda non viu ninguén un. Por iso hai que volver.", "Ghamusinos vistos: 0". Each direction draws its own ghamusino (small quadruped, big ears or horns, long tail, slightly suspicious) and a wordmark "ghamusinos" with a symbol that works at 24 px. The ghamusino is also the marker that walks the route.

## Home, required content

1. First viewport: wordmark, what this is in one plain sentence (rutas de senderismo e trail en Baiona, que se poden voar antes de camiñalas), main action "Voar a ruta" linking to the flight board, language switch Galego / Castellano (the Castellano link may be inert).
2. The route "Monte e petróglifos": 15,6 km, +731 m, 4 to 524 m, 5 h 26 min andando, 1 h 57 min correndo a 6:00 min/km, circular from Baiona; its real shape and real profile with terrain types.
3. The three history points, each with its own illustration, status and source.
4. The routes being prepared.
5. A close with the ghamusino and the action again; footer with attributions.

## Flight, required content

Everything the current app has: play/pause/replay, speed 1x 2x 4x, scrubbing on the real elevation profile with a keyboard-usable range input, live km of 15,6, altitude, slope, climbed, left to climb, descended, terrain now, technical difficulty, next fountain (distance), estimated time (andando or correndo with pace), history points list that jumps there, history card that opens near a point, terrain types on the profile, provisional notice, language switch, way back home. Order by importance: distance and what is under your feet first, the rest quieter. Use `Voo` and `estado(d)` from `kit/ruta.js`. Expose the instance as `window.voo` so it can be driven in tests. On phones the scene keeps at least half the first viewport, with play and profile always reachable.

---

## Direction A: Maqueta (`01-maqueta-portada`, `02-maqueta-voo`)

**Idea (round 2).** The real Baiona seen from the air, with bold paper labels on top. Round 1 was a layered card model; the user wanted a realistic map and kept the rest, so the name is only a label now.

**Home.** Full-bleed live map. White headline on the open sea; scrolling flies to the route, to each history point and ends at sunset over the bay. The hour of the light changes with each section.
**Flight.** Chase camera over the real hill, data on one paper label at the right (desktop) or a bottom sheet (phone), profile along the bottom with the ghamusino as the handle. The light is that of the walk when leaving at 9:30.
**Type.** Display: `letras-anybody` (wide, heavy). Body: `ui-rounded, "SF Pro Rounded", "Hiragino Maru Gothic ProN", Quicksand, Manjari, system-ui, sans-serif`. **Palette.** Surface #E4EDF2, ink #12303B, sea #1767A6 / #2F8FC4 / #7CC4DC, greens #9CCB3B #4E9A3F #22683F, heather #A77BB5, granite #C9CBD2, gorse #FFD21E, roof #F0683C.

## Direction B: Pedra (`03-pedra-portada`, `04-pedra-voo`)

**Idea.** Petroglyphs almost disappear in flat daylight; archaeologists and neighbours go at dusk with a torch and hold the light low against the rock, and the engravings appear. The site is a granite slab and you hold the light.

**Scene (WebGL).** A real granite surface: height map = multi-octave grain + soft undulation + cracks, mica sparkle, pinkish-grey mineral mottling, patches of yellow and grey-green lichen. Engravings are a height texture drawn at runtime on a 2D canvas (concentric circles with a radial groove, cup marks, spirals, deer and horses in the simple Galician bronze-age line style, the ghamusino hidden among them) with rounded pecked grooves, slightly irregular. Lighting per fragment from the normal, plus short self-shadow marching (8-12 taps) from a point light close to the surface. Light colour warm like a torch, ambient cool blue dusk; the stone always stays readable as stone (mid-grey, never a black page).
**Signature interaction (home).** The light follows the pointer or finger with a little lag; when idle it drifts slowly across the slab so engravings appear and vanish. Text never depends on the light. First viewport: the wordmark is carved in the granite in large monoline letters (draw your own stroke alphabet for "ghamusinos", geometric, with the grooves cut by the same tool as the circles) spanning the width, among circles and deer. After a moment the route groove is pecked point by point across the slab.
**Home composition.** One continuous rock from top to bottom: the page scrolls along the slab (one fixed canvas whose texture coordinates follow the scroll), and each section is a zone of the rock with its own engravings: the route as a carved groove with its profile, the three history points as three engravings lit when they come into view, the coming routes as faint marks "aínda sen gravar". Text sits on smoother, darker polished areas of the same stone (part of the shader or CSS shapes with irregular edges), never on glass cards.
**Flight composition (round 2).** The real hill (`real`) with a slate strip; leaving at 14:00 the light follows the clock and the walk ends at sunset. Round 1, replaced: the terrain itself carved in a granite block: smooth relief from the height grid (exaggeration 2x) with fine contour grooves, the sea as polished dark stone with a wet reflection, the route a deep groove that fills with lichen yellow as the ghamusino advances. Time passes as you fly: the light goes from a low dawn in the east through a high noon to a low sunset over the sea by km 15,6, so shadows and colour change along the route; show the walking hour derived from the estimated time, starting at 9:00 ("se saes ás 9:00"). At history points the camera drops close and the rings light up around the point. Data live on a polished slate strip at the left (desktop) with big carved numerals; on phones, a lower slab. The profile is a groove cut in the slab edge, scrubbing with a round stone.
**Type.** Display and numerals: `letras-grenze`. Body: `Charter, "Bitstream Charter", "Sitka Text", Cambria, serif`. **Palette.** Granite #8E8A88 to #C9BFB8 with rose #B99C92, slate #2B3138, dusk blue #4B6078, torch #FFD9A0, lichen yellow #E3B62B, lichen green #A9B89A, chalk text #F3EEE6. Yellow is lichen, only for the route and the current state.

## Direction C: Cartel (`05-cartel-portada`, `06-cartel-voo`)

**Idea.** A printed illustration, in the line of the flat, bold Galician graphic work of the mid 20th century and linocut posters: few inks, big shapes, gouge marks, slight misregistration. The route is told as a side journey: you walk the real profile from the harbour to the hill and back.

**Illustration language (SVG or canvas 2D, no photos).** Five inks: cobalt #1C3FAA, gorse #FFC91F, pine #0F6B4F, coral #FF6B4A, paper #F4F7FA (cool white), plus overprints from `mix-blend-mode: multiply` or precomputed mixes (cobalt over gorse gives deep green, coral over gorse gives orange). No outlines: shapes meet shapes. Gouge texture as sets of tapered strokes cut out of the ink, following each form (waves, slopes, trunks). Slight ink misregistration of 2-3 px on purpose. Drawn assets, with care: the bay with the Cíes islands on the horizon, Monterreal walls, harbour houses, fishing boats (dornas), gorse in flower, pines and eucalyptus, ferns, wild horses of the Groba, seagulls, the Virxe da Rocha holding her boat, the engraved rock with quadrupeds, the covered cruceiro, a stone fountain, clouds and rain, sun.
**Signature moment (home).** The first viewport is the poster: the whole hill seen from the bay as a tall landscape, built from 6-7 parallax ink layers; on load the inks are printed one after another (paper, yellow, coral, green, blue; about 1.4 s) with a small registration shift that settles. The headline is part of the picture, big, set on the sky or the hill. Then the scroll climbs down from the summit to the sea: the sections are heights of the same hill (cume 524 m, petróglifos, vila, mar) with an altitude marker at the edge that follows the scroll, and the illustration continues between them. Small loops of life: waves, gulls, gorse moving, a ghamusino that peeks out from behind something in each section and hides when you point at it.
**Flight composition (round 2).** The real hill (`real`) inside a printed frame, with poster labels and a coral marker. Round 1, replaced: a side-scrolling journey over the real profile (canvas 2D for performance), exaggerated about 2.5x, camera moving along with a walking ghamusino (articulated legs, ears that react, cadence tied to speed and slope; it pants uphill, runs in "correndo" mode). Foreground, ground, middle and far layers with parallax. The ground and props change with the real terrain type of each stretch: sendeiro = path among gorse, ferns and pines; pista = wide track with eucalyptus and stacked logs; urbano = houses, walls, lampposts; escaleiras = real steps. Fountains, the three history points and the summit appear as illustrated landmarks at their real km. The sky changes with height and progress (sea mist low, sun, cloud at the top, evening on the way back) with palette shifts inside the five inks. A small printed map with the real route shape and a dot keeps the aerial view. Data are printed on the poster border: a thick margin at the bottom with huge km, then the rest; the whole profile as a strip to scrub.
**Round 3.** Chosen by the user, who found the first colours childish. `paletas.json` maps the source inks to three palettes and `build.mjs` writes one copy per palette; bake the chosen one into the sources afterwards. The flight uses `simple: true` (relief and photo only).
**Type.** Display and numerals: `letras-barlow` (Barlow Condensed Bold, OFL). Body: `Seravek, "Gill Sans Nova", Ubuntu, Calibri, "DejaVu Sans", source-sans-pro, sans-serif`.
