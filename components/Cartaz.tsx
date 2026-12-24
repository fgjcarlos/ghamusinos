import type { CSSProperties } from 'react'

type Vista = {
  nome: 'ancho' | 'alto'
  /** The window over the painted world: x, y, width, height. */
  v: [number, number, number, number]
  /** x, y, size, facing right, blue. */
  barcos: [number, number, number, boolean, boolean?][]
}

// The same world seen through a wide or a tall window.
const VISTAS: Vista[] = [
  { nome: 'ancho', v: [-800, 0, 2260, 1272], barcos: [[-250, 878, 20, false, true], [196, 900, 30, true], [-420, 960, 46, false], [236, 978, 60, false], [-70, 1052, 112, true], [352, 1116, 68, false, true]] },
  { nome: 'alto', v: [325, -676, 900, 1948], barcos: [[372, 878, 26, true], [398, 1100, 88, true]] },
]
const [BX, BY, BK] = [1073, 1154, 0.94]

const caixa = ([x0, y0, w, h]: Vista['v'], x: number, y: number, a: number, b: number): CSSProperties => ({
  left: `${((x - x0) / w) * 100}%`, top: `${((y - y0) / h) * 100}%`, width: `${(a / w) * 100}%`, height: `${(b / h) * 100}%`,
})

function Imaxe({ nome }: { nome: string }) {
  return (
    <picture>
      <source media="(max-aspect-ratio: 4/5)" srcSet={`/portada/alto-${nome}.webp`} />
      <img src={`/portada/ancho-${nome}.webp`} alt="" fetchPriority={nome === 'ceo' ? 'high' : undefined} />
    </picture>
  )
}

/** The poster, in layers. Animar.tsx moves each one `data-avance` of the scroll. */
export function Cartaz({ descricion }: { descricion: string }) {
  return (
    <div className="marco" role="img" aria-label={descricion}>
      <div className="capa" data-avance="0.36"><Imaxe nome="ceo" /></div>
      <div className="capa" data-avance="0.3">
        {VISTAS.map(({ nome, v, barcos }) => barcos.map(([x, y, s, dereita, azul], i) => (
          <i
            key={`${nome}${i}`}
            className={`barco so-${nome}`}
            style={{
              ...caixa(v, x - (azul || !dereita ? 1.1 : 1) * s, y - 1.7 * s, 2.1 * s, 2.6 * s),
              backgroundImage: `url(/portada/barco-${azul ? 'azul' : 'barro'}.webp)`,
              scale: !azul && !dereita ? '-1 1' : undefined,
              animationDelay: `${-i * 1.7}s`,
              animationDuration: `${(4.6 + s / 40).toFixed(2)}s`,
            }}
          />
        )))}
      </div>
      <div className="capa" data-avance="0.24"><Imaxe nome="monte" /></div>
      <div className="capa" data-avance="0.14"><Imaxe nome="lomas" /></div>
      <div className="capa" data-avance="0.03"><Imaxe nome="chan" /></div>
      <div className="capa">
        {VISTAS.map(({ nome, v }) => <i key={nome} className={`bicho so-${nome}`} style={caixa(v, BX - 110 * BK, BY - 244 * BK, 240 * BK, 250 * BK)} />)}
        <Imaxe nome="rocha" />
      </div>
    </div>
  )
}

/** The closing drawing: [width, height, x, y, size] of each window. */
const FIN = { ancho: [1800, 1000, 1270, 806, 1.2], alto: [900, 1948, 480, 1526, 1.45] } as const

export function Peche({ descricion }: { descricion: string }) {
  return (
    <div className="marco-fin" role="img" aria-label={descricion}>
      <picture>
        <source media="(max-aspect-ratio: 4/5)" srcSet="/portada/peche-alto.webp" />
        <img src="/portada/peche-ancho.webp" alt="" loading="lazy" />
      </picture>
      {(['ancho', 'alto'] as const).map((n) => {
        const [w, h, x, y, k] = FIN[n]
        return <i key={n} className={`bicho-fin so-${n}`} style={caixa([0, 0, w, h], x - 120 * k, y - 234 * k, 250 * k, 240 * k)} />
      })}
    </div>
  )
}
