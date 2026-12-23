# Vuelo 3D (fase 1)
Prototype of the 3D flyover for one Baiona route: map, live panel, elevation profile. Track is provisional until the user records it.

## Specs
- S1: "un video del recorrido, eso estaria genial para las rutas, con un div al lado con todos los datos en vivo de cada tramo desnivel, km etc." Agreed form: real-time 3D flight in the browser, play/pause/scrub, map and profile in sync; panel at the side, below on mobile.
- S2: Live data agreed: km, altitude, slope, D+ done and remaining, surface, technical difficulty, estimated time (walking or running at the user's pace), next water and next history point. Near a history point the flight slows and its card opens.
- S3: History facts carry a source and a status (documentado / tradición oral / sin confirmar).
- S4: "Gallego y castellano".
- S5: "Los grabaré yo": the pipeline takes a GPX; the placeholder track is labelled as provisional in the UI.
- S6: MapLibre + Mapterhorn + PNOA with attribution; no paid tiles.

## Tasks
- [x] T1 · S2, S5 · GPX to route data pipeline and live-data functions with tests · parent · commit a991d25
- [x] T2 · S1-S4, S6 · Flight screen in gl/es, checked in desktop and mobile browser · parent · commit 5de39a6

## Log
- L1: "Vamos con una idea de proyecto. La idea se trata de tener un listado de rutas tanto de senderismo como para correr por de trail running. Con dificultad, datos detallados del recorrido, dureza, desnivel, terreno, notas de historia como pueden ser petroglifos, piedras historicas, minas etc. Las de trail con todos los detalles necesarios para un corredor. COmentarios de usuarios, login, autorizacion, autentificacion con clerk, con moderador ia en los comentarios o almenos que revise si alguno tiene un contenido no adecuado y lo borre. Seria para Baiona mi pueblo, me gustaria que fuese una app moderna, viva, conectada con la naturaleza y lleve a la gente a practicar mas deporte outdoor, caminos antiguos como los empredrados, curiosidades etc. La caputra es un video del recorrido, eso estaria genial para las rutas, con un div al lado con todos los datos en vivo de cada tramo desnivel, km etc. Poder descargar la ruta en distintos formatos etc. Esta es una primera idea, me gustaria que la desarrollases en profundad"
- L2: Answers: "es nuevo repo, mismi nombre, el otro se elimino"; "Los grabaré yo"; "Prueba del vuelo 3D"; "Gallego y castellano".
- L3: Later phases: 2 public site (5-8 routes, filters, downloads), 3 community (Clerk, comments, moderation that hides instead of deleting), 4 stamps, challenges, video export.
- L4: Provisional track from the BRouter public API (`hiking-mountain`), waypoints Pinzón, Virxe da Rocha, 42.09478/-8.85989, 42.08083/-8.84035, Outeiro dos Lameiros, Trindade, Pinzón. 15.6 km, +731 m.
- L5: Checked with 7 unit tests, typecheck, build and Chromium with software rendering: desktop, 390 px mobile, keyboard scrub, replay, drag to release the camera, running pace, reduced motion, no WebGL. Not measured: frame rate on a real GPU or phone.
- L6: Two archaeological sites known only from OpenStreetMap were left out on purpose: no documentary source, and exact locations of unsigned sites should not be promoted.
- L7: Technical difficulty shows "Sen avaliar" until the user records and rates the track.
- L8: "tiene que ser desplegada para acceder desde la cpn" (read as VPN). Deployed with `scripts/deploy.sh` on the Tailscale address, port 8781; `tailscale serve` was denied without root.
- L9: "Lo he probado y está bien. Me gusta. SI dale al #1". Host name and address removed from the code and from the branch history: `deploy.sh` asks Tailscale and writes `host.env` outside the repository.
