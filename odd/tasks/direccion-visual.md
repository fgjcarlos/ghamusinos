# Dirección visual (issue #7)
Three visual directions for the home and the flight, desktop and mobile, so the user can choose one. Boards in `design/baiona/`; the app is not touched until one is chosen (#8).

## Specs
- S1: "Dale a esa, pero en esta necesitamos ser meticulosos, darle la mejor ui/ux, utilizar animaciones, ilustraciones, iconos, hay un mcp tipo blender por si lo necesitas, etc. Algo visualmente atractivo."
- S2: Issue #7: "Al menos tres direcciones distintas del vuelo y la portada, en escritorio y móvil".
- S3: Issue #7: "Una elegida, con los motivos anotados".
- S4: Issue #7: "Decididos también nombre visible, logotipo y tono de los textos".
- S5: Original request: "una app moderna, viva, conectada con la naturaleza y lleve a la gente a practicar mas deporte outdoor".
- S6: Boards use real route data; anything not real yet is labelled. Keyboard, AA contrast and reduced motion work in every board.
- S7: L16: "el mapa no es necesario que sea un dibujo, buscaba algo realiasta en ese caso. por el resto las ideas estan bien, yo haria otra ronda"
- S8: L19, L20: direction Cartel chosen; colours "un poco infantil"; flight without 3D houses and trees.
- S9: L23: palette Toxo e granito; drawing style approved; "mas modernidad, elegancia [...] para el 2027".

## Tasks
- [x] T1 · S1, S2, S5, S6 · Direction "Maqueta": home and flight · parent
- [x] T2 · S1, S2, S5, S6 · Direction "Pedra": home and flight · parent
- [x] T3 · S1, S2, S5, S6 · Direction "Cartel": home and flight · parent
- [x] T5 · S7, S6 · Round 2: realistic map in the three flights and the Maqueta home · parent
- [x] T6 · S8 · Round 3: Cartel in three adult palettes, relief and photo only in the flight · parent
- [x] T7 · S9 · Round 4: new home and flight of the Cartel direction · parent
- [x] T7 · L26 · Trial board: new illustration in the home and the first kilometre, straighter lettering · parent
- [x] T7 · L28 · Round 5: the new illustration in the whole home and in the cards of the flight · parent
- [x] T7 · L30 · Logo redrawn from the new character · parent
- [x] T4 · S3, S4 · User chooses direction, name, logo and tone · user

## Decision
- **Direction: Cartel**, boards `07-cartel-ilustrado`, `06-cartel-voo` and `08-logo`. Why: it is the one the user liked (L19); the drawing tells the story and the flight shows the real hill, as asked in L16; the drawing style, the colours (L23) and the lettering (L28) are approved.
- **Colours:** Toxo e granito. **Lettering:** Archivo, narrow.
- **Visible name:** ghamusinos, in lower case.
- **Logo:** head of the ghamusino in profile (`design/baiona/logo/`).
- **Tone:** close, informal "ti"/"tú", short sentences, dry humour. The joke stays in headlines and closings; route data, warnings and history are always plain.

## Log
- L1: "Dale a esa, pero en esta necesitamos ser meticulosos, darle la mejor ui/ux, utilizar animaciones, ilustraciones, iconos, hay un mcp tipo blender por si lo necesitas, etc. Algo visualmente atractivo."
- L2: No Blender-like MCP and no image model are available in the session: scenes and illustrations are written in code from the real terrain.
- L3: The current CSS is not synced to `design/system.md`: this issue replaces that look. The system gets written from the chosen direction (#8).
- L4: "El mcp tipo blender es este: https://github.com/wrong-nebula/sculta". Used its CLI 0.4.7 (checksum verified, run in a container without network) for 13 pieces: `design/baiona/modelos/` to `kit/modelos.js`. Not registered as an MCP server.
- L5: Review rounds with own screenshots: A 14 points, B 14 points, C 17 + 16 points. Found and fixed in C: a crash near km 0,82 and two false sentences (petroglyphs and Virxe placed on the wrong side of the climb).
- L6: C home failed the same way three times with hand-coded buildings, so the method changed: `kit/gravado.js` prints the Sculta models as three-tone ink shapes.
- L7: `minutosCorrendo` and `equivalentes` added to the kit so the three boards use the app's running time (1 h 57 min at 6:00 min/km).
- L10: C approved after round 4 plus parent fixes (pier, headland, path on the slope, canvas distortion in the whole flight, summit sea, phone card, play button at the end). Boards published on the tailnet, port 8782, from a copy; transient unit `ghamusinos-laminas`, gone after a reboot.
- L11: B home accepted after round 2; B flight back for round 3 with the Sculta models as granite sculptures and 11 points.
- L12: A round 2: photo mode accepted; card terrain broken (holes and kilometre-long walls from ear-clipped contours). Replaced by `kit/terrazas.js`, cut triangle by triangle; checked with 0 open edges and cap area equal to land area at four sizes. Round 3 integrates it.
- L13: B approved after round 3 plus parent fixes: the whole flight was a mirror image (sea on the wrong side when leaving Baiona), camera swinging over history points, card over the landmark on phones, clouds, profile at 720 px. Published next to C.
- L14: The worker for A stopped on a provider quota limit; the parent finished it: route drawn half a model away, camera behind the walker at history points, landmarks and engravings, photo mode ribbon, phone layout, real flat map without WebGL, mouse wheel trapped by the model. The three boards passed play, pause, end and a sweep every 20 m; frame rate on a real phone is not measured.
- L15: Three directions published on the tailnet. T4 waits for the user.
- L16 (user, verbatim): "Bueno, el mapa no es necesario que sea un dibujo, buscaba algo realiasta en ese caso. por el resto las ideas estan bien, yo haria otra ronda"
- L17: Round 2 done. `kit/real.js` draws the real hill: Mapterhorn relief, PNOA 2023, 15,356 cadastre buildings, 240,616 trees placed from the photo. Checked in software rendering only: play, end, jumps, no WebGL, reduced motion, 360 to 1440 px. Not measured: frame rate on a real phone. Approximate: trees, walls, windows; bridges are not in the terrain model (km 1.7). Better trees need the IGN MDS50cm, which a person has to download (human check on the site).
- L18: Round 1 as a card model is in commit 42579ad.
- L19 (user, verbatim): "Me gusta la del cartel, quizas habria que mejorar colores y demas pero esa me gsuta. Una pregunta ¿es encesario renderizar todo el recorrido, es decir has puesto las casas en 3d y demas, o sea has modificado todo el mapa?"
- L20 (user, verbatim): "1. si probamos a quitarlas, si un poco infantil me parece, leugo en el movil no me dehja entrar me dice conexion insegura, probe con varios navegadores"
- L21: Round 3 done. Palettes in `design/baiona/paletas.json`, one built copy each; Barlow Condensed instead of Londrina, plain sun, straight panels, ghamusino head as the profile handle. Play, end, wheel and links checked on the served copies. Open in T4: palette, name, logo, tone.
- L22: The phone asks for HTTPS (TLS handshakes in the server log) and the boards are HTTP only. `tailscale serve` needs root: waits for the user. Frame rate on a real phone still not measured.
- L23 (user, verbatim): "Toxo e granito, en el movil bien, bueno. Me gustaria seguir con el diseño. Digamos que el estilo asi de dibujos lo doy por bueno, pero tiene que tener mas modernidad, elegancia, una app a la altura de estos ultimos tiempo, parece que esta hecha en los años 90, que no está mal, pero para el 2027 yo creo que podemos hacerlo mejor y darle un toque mas"
- L24: The user opened the boards on the phone: "en el movil bien".
- L25: Round 4 done. 18 checks on the served copies (scroll walk, stories, focus, calculator, language, play, end, keyboard, sweep) and screenshots from 360 to 1920 px. Without a GPU the walk is slow here (about 1 fps, emulated); its own work is about 1 ms and 28 stamps a frame, and it lowers its resolution if a device falls behind. Not measured on a real phone. Open in T4: name, logo and tone.
- L26 (user, verbatim): "sí, haz la prueba y súbela junto a las demás láminas. La tipografia no me gusta, muy redonda"
- L27: Trial board `07-cartel-ilustrado.html`: the scene drawn again without the Sculta models (`design/baiona/ilustracion/`), wide and tall compositions, one ghamusino for home and walk, walk from km 0 to 1.2. Archivo narrow instead of Mona, with Newsreader as second option behind the "Letra" button. Board 05 is not touched. Not measured on a real phone. Open: extend it to the whole walk and the close, and which lettering.
- L28 (user, verbatim): "Letras 1, ok me parece bien está chulo" (lettering 1 is Archivo narrow; it also answers yes to extending the drawing to the rest).
- L29: Round 5 done. `07-cartel-ilustrado.html` is the complete home: whole walk to km 15,6, petroglyphs, cruceiro, dusk, close. `06-cartel-voo.html` has the same lettering and drawn cards and goes back to 07. 05 stays as the previous round. In the walk the heights are real and the distances between stories are compressed. Checked on the served copies: 360 to 2560 px without overflow, scroll, keyboard, calculator, language, reduced motion, links. Not measured on a real phone. Open in T4: name, logo and tone.
- L30 (user, verbatim): "sí, redibuja el logo a partir del personaje nuevo"
- L31: Logo done: `08-logo.html` and `design/baiona/logo/`. Used in the header of 07, the marker of the flight and the browser tab of both. Open in T4: name and tone.
- L32 (user, verbatim): "sí, me vale, haz el commit" (logo approved).
- L33 (user, verbatim): "sí, me valen los dos, prepara el pull request" (visible name and tone as proposed; T4 done).
