# Models

`ghamusino.sculta` and `pezas.sculta` are the sources of the 3D pieces in `kit/modelos.js`, made with [Sculta](https://github.com/wrong-nebula/sculta) 0.4.7 (GPL-3.0; the tool is not part of this repository or of the site).

To change a piece, edit its source, export both files and convert them:

```sh
sculta eval --strict --scene --out ghamusino.glb ghamusino.sculta
sculta eval --strict --scene --out pezas.glb pezas.sculta
node converter.mjs ghamusino.glb pezas.glb
```

Parts that move (legs, head, ears, tail) stay separate in the ghamusino. Pieces are grouped by the name before the first underscore.
