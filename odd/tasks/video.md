# Vertical video (issue #30)
The flight as a video to share on social media.

## Specs
- S1: Issue #30: "MP4 vertical con distancia, perfil y nombre de la ruta".
- S2: Issue #30: "Incluye las atribuciones de los mapas".
- S3: Issue #30: "El vídeo sale fluido aunque el dispositivo sea lento".

## Tasks
- [x] T1 · S1, S2, S3 · `pnpm video`: draws it frame by frame, in Galician or Spanish · parent
- [ ] T2 · Draw it again once the route is recorded (#4): today it says "trazado provisional" · parent
- [ ] T3 · Post it. It names `ghamusinos.es`, so not before the new website is there (#17) · user

## Log
- L1: It is made on the server, not on the visitor's phone. Recording the screen of a slow phone gives a slow video, and iPhones and Androids do not record alike.
- L2: The camera is the one of the flight with `amplo` 3: at 460 m per second its usual turns, up to 102° per second, make one dizzy. They stay under 26°.
- L3: The top and bottom of the picture have nothing to read: Instagram and TikTok put their buttons there.
- L4: Without a graphics card a frame takes about a second, nearly all of it in the 3D ground. More pages or browsers at once do not help: one already uses every core. Painting only the new piece of the line saved 15 %; not worth the code.
