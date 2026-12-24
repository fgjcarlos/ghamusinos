import { SITIO } from './meta.ts'
import { PASO, en, lonxitude, minutosAndando, type Lingua, type Ruta } from './ruta.ts'
import { textos } from './textos.ts'
import { textosDescargas } from './textos-descargas.ts'

export const FORMATOS = {
  gpx: 'application/gpx+xml',
  tcx: 'application/vnd.garmin.tcx+xml',
  kml: 'application/vnd.google-earth.kml+xml',
  geojson: 'application/geo+json',
} as const
export type Formato = keyof typeof FORMATOS

/** A line nobody has walked must not guide anybody. */
export const descargable = (r: Pick<Ruta, 'provisional'>) => !r.provisional

const xml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const CABECEIRA = '<?xml version="1.0" encoding="UTF-8"?>\n'

/** TCX allows 10 letters for the name of a point: the whole words that fit, without the article or a loose "da". */
export const curto = (nome: string, max = 10) => {
  let s = ''
  for (const p of nome.replace(/^(?:a|o|as|os|la|el|las|los) /i, '').split(' ')) if (`${s} ${p}`.trim().length <= max) s = `${s} ${p}`.trim(); else break
  return s.replace(/(?: (?:da|de|do|das|dos|a|o|la|el|e|y))+$/i, '') || nome.slice(0, max).trim()
}

function datos(ruta: Ruta, lang: Lingua) {
  const t = textosDescargas[lang]
  return {
    nome: ruta.nome[lang],
    url: `${SITIO}/${lang}/rutas/${ruta.slug}`,
    aviso: t.aviso,
    creditos: `ghamusinos. ${t.creditos}`,
    puntos: ruta.puntos.map((p) => ({
      ...p,
      nome: p.nome[lang],
      alt: en(ruta.mostras, p.d)[2].toFixed(1),
      texto: p.tipo === 'auga' ? t.auga : `${p.texto![lang]} ${textos[lang].estados[p.estado!]}. ${t.fonte}: ${p.fonte!.nome}.`,
      url: p.fonte?.url,
    })),
  }
}
type Datos = ReturnType<typeof datos>

function gpx({ mostras }: Ruta, x: Datos) {
  return `${CABECEIRA}<gpx version="1.1" creator="ghamusinos" xmlns="http://www.topografix.com/GPX/1/1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd">
<metadata><name>${xml(x.nome)}</name><desc>${xml(`${x.aviso} ${x.creditos}`)}</desc><author><name>ghamusinos</name></author><link href="${xml(x.url)}"/></metadata>
${x.puntos.map((p) => `<wpt lat="${p.lat}" lon="${p.lon}"><ele>${p.alt}</ele><name>${xml(p.nome)}</name><desc>${xml(p.texto)}</desc>${p.url ? `<link href="${xml(p.url)}"/>` : ''}<sym>${p.tipo === 'auga' ? 'Water Source' : 'Scenic Area'}</sym></wpt>`).join('\n')}
<trk><name>${xml(x.nome)}</name><desc>${xml(x.aviso)}</desc><src>${xml(x.creditos)}</src><link href="${xml(x.url)}"/><trkseg>
${mostras.map(([lon, lat, alt]) => `<trkpt lat="${lat}" lon="${lon}"><ele>${alt}</ele></trkpt>`).join('\n')}
</trkseg></trk>
</gpx>
`
}

/** A course. Every point of a TCX needs a time: ours is the walking time, from an invented start. */
function tcx(ruta: Ruta, x: Datos) {
  const { mostras } = ruta
  const segundos = (d: number) => { const m = en(mostras, d); return Math.round(60 * minutosAndando(d, m[3], m[4])) }
  const hora = (d: number) => `<Time>${new Date(Date.UTC(2026, 0, 1, 8) + segundos(d) * 1000).toISOString().replace('.000', '')}</Time>`
  const sitio = (lat: number, lon: number) => `<LatitudeDegrees>${lat}</LatitudeDegrees><LongitudeDegrees>${lon}</LongitudeDegrees>`
  const [[lonA, latA], [lonB, latB]] = [mostras[0], mostras.at(-1)!]
  const nome = x.nome.length <= 15 ? x.nome : ruta.slug.slice(0, 15)
  return `${CABECEIRA}<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2 http://www.garmin.com/xmlschemas/TrainingCenterDatabasev2.xsd">
<Courses><Course><Name>${xml(nome)}</Name>
<Lap><TotalTimeSeconds>${segundos(lonxitude(ruta))}</TotalTimeSeconds><DistanceMeters>${lonxitude(ruta)}</DistanceMeters><BeginPosition>${sitio(latA, lonA)}</BeginPosition><EndPosition>${sitio(latB, lonB)}</EndPosition><Intensity>Active</Intensity></Lap>
<Track>
${mostras.map(([lon, lat, alt], i) => `<Trackpoint>${hora(i * PASO)}<Position>${sitio(lat, lon)}</Position><AltitudeMeters>${alt}</AltitudeMeters><DistanceMeters>${i * PASO}</DistanceMeters></Trackpoint>`).join('\n')}
</Track>
<Notes>${xml(`${x.nome}. ${x.aviso} ${x.creditos} ${x.url}`)}</Notes>
${x.puntos.map((p) => {
    // On the line, not at the place: watches warn when the two meet.
    const [lon, lat] = en(mostras, p.d)
    return `<CoursePoint><Name>${xml(curto(p.nome))}</Name>${hora(p.d)}<Position>${sitio(lat, lon)}</Position><AltitudeMeters>${p.alt}</AltitudeMeters><PointType>${p.tipo === 'auga' ? 'Water' : 'Generic'}</PointType><Notes>${xml(`${p.nome}. ${p.texto}`)}</Notes></CoursePoint>`
  }).join('\n')}
</Course></Courses>
</TrainingCenterDatabase>
`
}

function kml({ mostras }: Ruta, x: Datos) {
  return `${CABECEIRA}<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:atom="http://www.w3.org/2005/Atom"><Document>
<name>${xml(x.nome)}</name><atom:author><atom:name>ghamusinos</atom:name></atom:author><atom:link href="${xml(x.url)}"/><description>${xml(`${x.aviso} ${x.creditos} ${x.url}`)}</description>
<Style id="ruta"><LineStyle><color>ffbd2f4a</color><width>4</width></LineStyle></Style>
<Placemark><name>${xml(x.nome)}</name><styleUrl>#ruta</styleUrl><LineString><tessellate>1</tessellate><altitudeMode>clampToGround</altitudeMode><coordinates>
${mostras.map(([lon, lat, alt]) => `${lon},${lat},${alt}`).join('\n')}
</coordinates></LineString></Placemark>
${x.puntos.map((p) => `<Placemark><name>${xml(p.nome)}</name><description>${xml(p.url ? `${p.texto} ${p.url}` : p.texto)}</description><Point><coordinates>${p.lon},${p.lat},${p.alt}</coordinates></Point></Placemark>`).join('\n')}
</Document></kml>
`
}

function geojson(ruta: Ruta, x: Datos) {
  const [, , , subida, baixada] = ruta.mostras.at(-1)!
  const peza = (type: string, coordinates: unknown, properties: object) => ({ type: 'Feature', properties, geometry: { type, coordinates } })
  return JSON.stringify({
    type: 'FeatureCollection',
    features: [
      peza('LineString', ruta.mostras.map(([lon, lat, alt]) => [lon, lat, alt]), { name: x.nome, distance_m: lonxitude(ruta), ascent_m: Math.round(subida), descent_m: Math.round(baixada), warning: x.aviso, attribution: x.creditos, url: x.url }),
      ...x.puntos.map((p) => peza('Point', [p.lon, p.lat, Number(p.alt)], { name: p.nome, type: p.tipo === 'auga' ? 'water' : 'history', description: p.texto, url: p.url })),
    ],
  }) + '\n'
}

export function descarga(ruta: Ruta, lang: Lingua, formato: Formato): string {
  if (!descargable(ruta)) throw new Error(`${ruta.slug} is provisional`)
  return { gpx, tcx, kml, geojson }[formato](ruta, datos(ruta, lang))
}
