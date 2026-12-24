import type { Formato } from './descargas.ts'

const gl = {
  titulo: 'Descargar a ruta',
  explica: 'Gratis e sen rexistro. A liña é a que gravamos no monte.',
  aindaNon: 'Aínda non se pode: a liña é provisional e podería levarte por mal camiño. Cando a gravemos no monte, estará aquí en GPX, TCX, KML e GeoJSON.',
  para: {
    gpx: 'Reloxos e apps de móbil',
    tcx: 'Garmin, con tempos andando',
    kml: 'Google Earth',
    geojson: 'Programas de mapas',
  } satisfies Record<Formato, string>,
  condicions: (ligazon: string) => `Non é unha ruta oficial: vas baixo a túa [responsabilidade](${ligazon}).`,
  // What follows goes inside the files, which travel without the page.
  aviso: 'Non é unha ruta oficial nin leva seguro, e o camiño pode cambiar: fíate do que vexas no terreo. Vas baixo a túa responsabilidade. En emerxencia, chama ao 112.',
  creditos: 'Altitudes: © Mapterhorn, con datos do MDT02 (CC BY 4.0 scne.es). Fontes de auga: © colaboradores de OpenStreetMap (ODbL).',
  auga: 'Non comprobamos se bota auga nin se é potable.',
  fonte: 'Fonte do dato',
}
const es: typeof gl = {
  titulo: 'Descargar la ruta',
  explica: 'Gratis y sin registro. La línea es la que grabamos en el monte.',
  aindaNon: 'Todavía no se puede: la línea es provisional y podría llevarte por mal camino. Cuando la grabemos en el monte, estará aquí en GPX, TCX, KML y GeoJSON.',
  para: {
    gpx: 'Relojes y apps de móvil',
    tcx: 'Garmin, con tiempos andando',
    kml: 'Google Earth',
    geojson: 'Programas de mapas',
  },
  condicions: (ligazon) => `No es una ruta oficial: vas bajo tu [responsabilidad](${ligazon}).`,
  aviso: 'No es una ruta oficial ni lleva seguro, y el camino puede cambiar: fíate de lo que veas en el terreno. Vas bajo tu responsabilidad. En emergencia, llama al 112.',
  creditos: 'Altitudes: © Mapterhorn, con datos del MDT02 (CC BY 4.0 scne.es). Fuentes de agua: © colaboradores de OpenStreetMap (ODbL).',
  auga: 'No hemos comprobado si echa agua ni si es potable.',
  fonte: 'Fuente del dato',
}
export const textosDescargas = { gl, es }
