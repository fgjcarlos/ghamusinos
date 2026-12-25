# Design system

Rules for every screen, taken from the chosen direction (Cartel, #7). Implemented in `app/globals.css`; the flight (`components/Voo.tsx`) is the reference for dark screens and the route page for light ones. Reasons and history: `design/baiona/README.md`, `odd/tasks/direccion-visual.md`.

**Idea.** The drawn hill tells the story, the real hill is the map. Drawings go on covers and cards, never on top of the real map as fake terrain.

## Colour

| Token | Value | Use |
| --- | --- | --- |
| `--pedra` | #F0F1EC | Light ground, text on dark |
| `--tinta` | #202722 | Text on light and on gorse |
| `--noite` | #161C1A | The instrument panel, dark ground |
| `--granito` | #232C29 | Main button on light screens |
| `--toxo` | #E3B431 | Only the route already walked, the main action and the current state |
| `--claro` | pedra at 76 % | Secondary text on dark. Never lighter than this |
| `--vidro` | noite at 88 % | Buttons that float on the map |
| `--sendeiro` `--pista` `--empedrado` `--urbano` `--escaleiras` | | Terrain. Always next to its name, colour alone says nothing. Cobbles are also cut into stones |

If gorse is on something that is neither the route, the action nor the state, it is wrong. Yellow text on a light ground does not reach AA: use ink.

## Type

Archivo, one family. Headings and the big figure: weight 650 to 700, width 78 %, letter spacing -0.012 em, line height about 1.05. Text: weight 500 (450 in long notes), normal width, 15 to 16 px; nothing under 13 px, and 12 px only for the map credits. Figures are tabular. No capitals for labels.

## Pieces

| Class | What it is |
| --- | --- |
| `.voar` | Round main action. One per screen |
| `.redondo` | Round icon button on the map or a card |
| `.pastilla` | Secondary button on the panel |
| `.par` | Two or more exclusive options: links, or radios inside a `fieldset` |
| `.tarxeta` | Light card with drawing, title, text and source |
| `.panel` | The instrument: one per screen, the rest opens on demand |
| `Pe` | The footer: notices, credits. On every page except the flight, which links to them from its panel |
| `TarxetaRuta` | A route in a list: drawing of its best place, figures, tags. No box around it |
| `.etiquetas` | Tags: underlined links to the routes that share them. Never pills, which are for choosing |
| `.filtros` | Options that add up, as checkboxes with the look of a pill. Ink when chosen, not gorse |
| `Folla` | A light page to read: header, language, footer, 1080 px wide. Two columns when there is room, separated by space |
| `inicio.css` | The home page: the only one with the drawing full screen. `.boton` is its main button, and its night and ink are those of the drawing |
| `Plano` | The topographic map in a window. The route in violet `#4a2fbd` over white: no colour of the MTN is like it |
| `Forma` | The route from above. Also stands in for the map while it loads or when it cannot |

Radius: 24 to 28 px for cards and panels, full for buttons. No borders or nested boxes: separate with space, or one `--fina` line. Shadow only under what floats on the map.

## Drawings

Place cards use `public/rutas/<slug>/<point id>.webp`, 784 x 356, and `"imaxe": true` on the point in `ficha.json`. A point without a drawing shows the text only. They are painted by `mini()` in `design/baiona/ilustracion/andar.js`.

## Logo

Files and rules in `design/baiona/logo/`. In the app: `public/marca/` (symbol for dark and for gorse), `app/icon.svg` and `app/apple-icon.png`. The visible name is `ghamusinos`, in lower case.

## Words

Galician and Spanish, "ti"/"tú", short sentences, dry humour. The joke stays in headlines and closings. Data, warnings and history are always plain, and history carries its source.

## Behaviour

- Works from 320 px, and on a phone on its side. Touch targets of 44 px; the only exception is a link inside text.
- Keyboard: everything reachable, 3 px gorse focus ring. In the flight, Space plays, the arrows move 200 m, Escape closes the card.
- Movement: `--saida` curve, 0.3 to 0.7 s, only to show where something comes from. With reduced motion there are no animations and the camera does not follow.
- Text on the photo needs the dark veil (`.veo`) or its own ground.
- Labels on the map never cover each other: history first, then summits, then water.
- Map credits stay visible, and are repeated in the panel. On a phone the open panel covers them.
- When something fails, say what still works.
