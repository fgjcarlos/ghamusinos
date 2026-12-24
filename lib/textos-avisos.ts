import titular from '../data/titular.json' with { type: 'json' }
import type { Lingua } from './ruta.ts'

/** Pages of notices, in the order of the footer. Their address is the same in both languages. */
export const PAXINAS = ['seguridade', 'legal', 'privacidade', 'creditos'] as const
export type Paxina = (typeof PAXINAS)[number]
/** [title, paragraphs]. A paragraph takes [text](address) links; a list is an array of them. */
export type Seccion = [string, (string | string[])[]]
type Textos = Record<Paxina, { titulo: string; descricion: string; entrada: string; seccions: Seccion[] }>

const { nome, contacto } = titular as { nome: string | null; contacto: string | null }
/** Who runs the site and how to reach them. Until data/titular.json says it, the pages admit it is missing. */
const quen = (falta: string) => nome ?? falta
const onde = (falta: string) => (contacto ? `[${contacto}](mailto:${contacto})` : falta)

// Every piece of advice links to where it comes from. Checked on 2026-12-24.
const AEMET = (l: Lingua) => `https://www.aemet.es/${l}/eltiempo/prediccion/municipios/baiona-id36003`
const IRDI = 'https://mediorural.xunta.gal/gl/temas/defensa-monte/irdi'
const CONSELLOS_112 = 'https://www.axega112.gal/gl/content/montanismo-sendeirismo-running'
const CHAMADA_112 = 'https://www.axega112.gal/gl/content/chamada-ao-112'
const LUMES = 'https://www.xunta.gal/dog/Publicados/2026/20260629/AnuncioG0426-230626-0004_es.html'
const CAZA = 'https://www.xunta.gal/notas-de-prensa/-/nova/024625/tempada-xeral-caza-comezara-18-outubro-estenderase-ata-6-xaneiro-2027'
const LEI_CAZA = 'https://www.boe.es/buscar/act.php?id=BOE-A-2014-887'
const CCBY = 'https://creativecommons.org/licenses/by/4.0/deed'

const gl: Textos = {
  seguridade: {
    titulo: 'Antes de saír ao monte',
    descricion: 'Emerxencias, tempo, risco de incendio e batidas: o que hai que mirar antes de facer unha ruta en Baiona.',
    entrada: 'Cinco minutos de comprobacións antes de saír. Se algo non cadra, o monte segue aí mañá.',
    seccions: [
      ['Se pasa algo', [
        `Chama ao **112**. [É gratuíto e atende as 24 horas](${CHAMADA_112}).`,
        'Di que pasou, cantas persoas sodes, o nome da ruta e o quilómetro ou o último sitio polo que pasaches. Se podes, le as coordenadas que dá o teléfono.',
        'Se a túa compañía non ten cobertura, chama igual: o 112 pode entrar pola rede doutra. Pero pode haber sitios sen ningunha, e nós non comprobamos onde.',
      ]],
      ['Antes de saír', [
        `Isto é o que [recomenda o 112 de Galicia](${CONSELLOS_112}):`,
        [
          'Prepara a ruta e escolle unha ao teu nivel.',
          'Evita ir en solitario e fai a ruta con luz do día.',
          'Avisa a alguén de por onde vas e de canto pensas tardar.',
          'Leva o móbil cargado, coa localización activada e, se podes, unha batería de reposto.',
          'Leva auga, comida, roupa de reposto, lanterna, chifre, manta térmica e un mapa.',
          'En grupo, non vos separedes.',
        ],
      ]],
      ['O tempo', [
        `Mira a [predición da AEMET para Baiona](${AEMET('gl')}) e se hai algún aviso activo. Tamén podes consultar [MeteoGalicia](https://www.meteogalicia.gal).`,
        'Con aviso por vento, choiva ou tormenta, déixao para outro día.',
      ]],
      ['Lume', [
        `A Xunta publica cada día o [risco de incendio de cada concello](${IRDI}). Se en Baiona é moi alto ou extremo, non subas.`,
        `Se ves fume ou lume, [chama ao 085 ou ao 112](${LUMES}). Afástate en sentido contrario ao avance do lume.`,
        'Non fagas lume nin tires cabichas.',
      ]],
      ['Caza e batidas', [
        `As batidas de xabaril fanse sobre todo de agosto a febreiro, os xoves, sábados, domingos e festivos. [As datas cambian cada tempada](${CAZA}) e pode haber permisos fóra delas.`,
        'Non coñecemos ningún mapa público que diga onde hai batida cada día. Se ves carteis, coches xuntos ou xente con chaleco de cores vivas, ou se oes disparos, non sigas: fai que te vexan e te oian, e pregunta ou da a volta.',
        `Leva roupa de cores vivas e o can atado. A lei obriga aos cazadores a [descargar a arma se hai xente allea á cacería a menos de 50 metros](${LEI_CAZA}), pero primeiro teñen que verte.`,
      ]],
      ['No camiño', [
        'Unha ruta desta web non é un permiso de paso. Respecta os peches, os sinais e as fincas, e deixa as cancelas como estaban.',
        'Non pises nin toques os petróglifos, e non te achegues ao gando nin aos cabalos soltos.',
        'O que lés aquí pode ter cambiado. Se o monte di outra cousa, faille caso ao monte.',
      ]],
    ],
  },
  legal: {
    titulo: 'Aviso legal',
    descricion: 'Quen fai ghamusinos e en que condicións podes usar a web.',
    entrada: 'Quen está detrás desta web e que podes esperar dela.',
    seccions: [
      ['Quen a fai', [
        `Responsable: ${quen('pendente de completar')}.`,
        `Contacto: ${onde('pendente de completar')}.`,
        'Esta web non ten publicidade nin vende nada.',
      ]],
      ['Para que serve a información', [
        'As rutas, os tempos e as notas de dificultade son orientativos. Cada páxina di o que está sen comprobar.',
        'Un camiño pode estar cortado, cambiar ou estropearse despois de publicado. Non podemos garantir que estea aberto nin en bo estado.',
        'Antes de saír, le [o que hai que comprobar](/gl/seguridade). A decisión de ir, seguir ou dar a volta é túa.',
        'Un trazado marcado como provisional non serve para orientarse.',
      ]],
      ['Uso dos contidos', [
        'Os textos, os debuxos e o logo son de ghamusinos. Se queres usalos, pregunta antes.',
        'Os mapas, as fotos aéreas e os camiños son doutras fontes, coas súas propias licenzas: están nos [créditos](/gl/creditos).',
      ]],
      ['Ligazóns a outras webs', ['Enlazamos fontes e servizos públicos. Non controlamos o que publican nin os seus cambios.']],
      ['Se ves un erro', [`Un camiño cortado, un dato mal ou algo que non debería estar publicado: dínolo e corrixímolo. Contacto: ${onde('pendente de completar')}.`]],
    ],
  },
  privacidade: {
    titulo: 'Privacidade',
    descricion: 'Que datos trata ghamusinos: sen contas, sen cookies e sen estatísticas.',
    entrada: 'Non hai contas, nin cookies, nin estatísticas de visitas. Non sabemos quen es.',
    seccions: [
      ['O que non facemos', [
        'Non che pedimos ningún dato nin gardamos nada no teu dispositivo. Tampouco pedimos a túa localización.',
        'Non hai publicidade nin seguimento doutras empresas. A letra e os debuxos sérvense desde esta mesma web.',
      ]],
      ['O que ocorre ao abrir unha páxina', [
        'Para mandarche a páxina, o servidor recibe o enderezo IP da túa conexión, como calquera web. Úsase só para iso e non gardamos un rexistro de visitas.',
        'A base legal é o interese lexítimo en que a web funcione.',
      ]],
      ['O mapa en 3D', [
        'Ao abrir o voo, o teu navegador pide o mapa directamente a dous servizos. Reciben o teu enderezo IP e que zona do mapa estás a ver:',
        [
          '[Instituto Geográfico Nacional](https://www.ign.es), a foto aérea.',
          '[Mapterhorn](https://mapterhorn.com), o relevo. Usa a rede de Cloudflare, que pode tratar datos fóra da Unión Europea.',
        ],
        'As demais páxinas, incluída a ficha de cada ruta, non piden nada a terceiros.',
      ]],
      ['Os teus dereitos', [
        `Se nos escribes, usaremos o teu enderezo só para contestarche. Podes pedir acceder aos teus datos, corrixilos, borralos, limitar o seu uso ou opoñerte a el. Responsable: ${quen('pendente de completar')}. Contacto: ${onde('pendente de completar')}.`,
        'Se cres que non o facemos ben, podes reclamar ante a [Axencia Española de Protección de Datos](https://www.aepd.es).',
      ]],
    ],
  },
  creditos: {
    titulo: 'Créditos',
    descricion: 'De onde saen os mapas, as fotos aéreas, os camiños e a letra de ghamusinos.',
    entrada: 'Esta web existe grazas a datos que outros publican en aberto.',
    seccions: [
      ['Foto aérea', [
        `PNOA [CC-BY 4.0](${CCBY}.gl) [scne.es](https://www.scne.es), do Instituto Geográfico Nacional. Axustamos a cor e completamos os ocos onde non hai foto.`,
        'A vista da portada usa a foto PNOA 2023 servida pola Xunta de Galicia, CC-BY 4.0 scne.es, con edificios feitos a partir da Dirección Xeral do Catastro e alturas do lidar da Xunta de Galicia.',
      ]],
      ['Relevo e altitudes', [
        '[© Mapterhorn](https://mapterhorn.com/attribution), que une datos abertos de moitos países. Nesta zona:',
        [
          `España: MDT02-cob2 2015-2021 e lidar 2022-2025, [CC-BY 4.0](${CCBY}.gl) scne.es.`,
          'Portugal: Direção-Geral do Território, CC-BY 4.0.',
          'O resto: Copernicus GLO-30. © DLR e.V. 2010-2014 e © Airbus Defence and Space GmbH 2014-2018, facilitado baixo COPERNICUS pola Unión Europea e a ESA; todos os dereitos reservados.',
        ],
        'Suavizamos as altitudes para calcular a subida: [así o facemos](/gl/como-medimos).',
      ]],
      ['Camiños, fontes e cumes', ['[© colaboradores de OpenStreetMap](https://www.openstreetmap.org/copyright), baixo licenza ODbL. O trazado provisional está calculado sobre eses camiños.']],
      ['Historia', ['Cada texto leva a súa fonte ao lado, na ficha da ruta e no voo.']],
      ['Dificultade', ['Usamos o método [MIDE](https://montanasegura.com). As notas póñemolas nós.']],
      ['Letra e programas', ['Letra Archivo, de Omnibus-Type, con licenza SIL Open Font. O mapa funciona con [MapLibre GL JS](https://maplibre.org) e a web con Next.js e React.']],
    ],
  },
}

const es: Textos = {
  seguridade: {
    titulo: 'Antes de salir al monte',
    descricion: 'Emergencias, tiempo, riesgo de incendio y batidas: lo que hay que mirar antes de hacer una ruta en Baiona.',
    entrada: 'Cinco minutos de comprobaciones antes de salir. Si algo no cuadra, el monte sigue ahí mañana.',
    seccions: [
      ['Si pasa algo', [
        `Llama al **112**. [Es gratuito y atiende las 24 horas](${CHAMADA_112}).`,
        'Di qué ha pasado, cuántas personas sois, el nombre de la ruta y el kilómetro o el último sitio por el que pasaste. Si puedes, lee las coordenadas que da el teléfono.',
        'Si tu compañía no tiene cobertura, llama igual: el 112 puede entrar por la red de otra. Pero puede haber sitios sin ninguna, y no hemos comprobado dónde.',
      ]],
      ['Antes de salir', [
        `Esto es lo que [recomienda el 112 de Galicia](${CONSELLOS_112}):`,
        [
          'Prepara la ruta y elige una a tu nivel.',
          'Evita ir en solitario y haz la ruta con luz del día.',
          'Avisa a alguien de por dónde vas y de cuánto piensas tardar.',
          'Lleva el móvil cargado, con la localización activada y, si puedes, una batería de repuesto.',
          'Lleva agua, comida, ropa de repuesto, linterna, silbato, manta térmica y un mapa.',
          'En grupo, no os separéis.',
        ],
      ]],
      ['El tiempo', [
        `Mira la [predicción de la AEMET para Baiona](${AEMET('es')}) y si hay algún aviso activo. También puedes consultar [MeteoGalicia](https://www.meteogalicia.gal).`,
        'Con aviso por viento, lluvia o tormenta, déjalo para otro día.',
      ]],
      ['Fuego', [
        `La Xunta publica cada día el [riesgo de incendio de cada municipio](${IRDI}). Si en Baiona es muy alto o extremo, no subas.`,
        `Si ves humo o fuego, [llama al 085 o al 112](${LUMES}). Aléjate en sentido contrario al avance del fuego.`,
        'No hagas fuego ni tires colillas.',
      ]],
      ['Caza y batidas', [
        `Las batidas de jabalí se hacen sobre todo de agosto a febrero, los jueves, sábados, domingos y festivos. [Las fechas cambian cada temporada](${CAZA}) y puede haber permisos fuera de ellas.`,
        'No conocemos ningún mapa público que diga dónde hay batida cada día. Si ves carteles, coches juntos o gente con chaleco de colores vivos, o si oyes disparos, no sigas: haz que te vean y te oigan, y pregunta o da la vuelta.',
        `Lleva ropa de colores vivos y el perro atado. La ley obliga a los cazadores a [descargar el arma si hay gente ajena a la cacería a menos de 50 metros](${LEI_CAZA}), pero primero tienen que verte.`,
      ]],
      ['En el camino', [
        'Una ruta de esta web no es un permiso de paso. Respeta los cierres, las señales y las fincas, y deja las cancelas como estaban.',
        'No pises ni toques los petroglifos, y no te acerques al ganado ni a los caballos sueltos.',
        'Lo que lees aquí puede haber cambiado. Si el monte dice otra cosa, hazle caso al monte.',
      ]],
    ],
  },
  legal: {
    titulo: 'Aviso legal',
    descricion: 'Quién hace ghamusinos y en qué condiciones puedes usar la web.',
    entrada: 'Quién está detrás de esta web y qué puedes esperar de ella.',
    seccions: [
      ['Quién la hace', [
        `Responsable: ${quen('pendiente de completar')}.`,
        `Contacto: ${onde('pendiente de completar')}.`,
        'Esta web no tiene publicidad ni vende nada.',
      ]],
      ['Para qué sirve la información', [
        'Las rutas, los tiempos y las notas de dificultad son orientativos. Cada página dice lo que está sin comprobar.',
        'Un camino puede estar cortado, cambiar o estropearse después de publicado. No podemos garantizar que esté abierto ni en buen estado.',
        'Antes de salir, lee [lo que hay que comprobar](/es/seguridade). La decisión de ir, seguir o dar la vuelta es tuya.',
        'Un trazado marcado como provisional no sirve para orientarse.',
      ]],
      ['Uso de los contenidos', [
        'Los textos, los dibujos y el logo son de ghamusinos. Si quieres usarlos, pregunta antes.',
        'Los mapas, las fotos aéreas y los caminos son de otras fuentes, con sus propias licencias: están en los [créditos](/es/creditos).',
      ]],
      ['Enlaces a otras webs', ['Enlazamos fuentes y servicios públicos. No controlamos lo que publican ni sus cambios.']],
      ['Si ves un error', [`Un camino cortado, un dato mal o algo que no debería estar publicado: dínoslo y lo corregimos. Contacto: ${onde('pendiente de completar')}.`]],
    ],
  },
  privacidade: {
    titulo: 'Privacidad',
    descricion: 'Qué datos trata ghamusinos: sin cuentas, sin cookies y sin estadísticas.',
    entrada: 'No hay cuentas, ni cookies, ni estadísticas de visitas. No sabemos quién eres.',
    seccions: [
      ['Lo que no hacemos', [
        'No te pedimos ningún dato ni guardamos nada en tu dispositivo. Tampoco pedimos tu localización.',
        'No hay publicidad ni seguimiento de otras empresas. La letra y los dibujos se sirven desde esta misma web.',
      ]],
      ['Lo que ocurre al abrir una página', [
        'Para mandarte la página, el servidor recibe la dirección IP de tu conexión, como cualquier web. Se usa solo para eso y no guardamos un registro de visitas.',
        'La base legal es el interés legítimo en que la web funcione.',
      ]],
      ['El mapa en 3D', [
        'Al abrir el vuelo, tu navegador pide el mapa directamente a dos servicios. Reciben tu dirección IP y qué zona del mapa estás viendo:',
        [
          '[Instituto Geográfico Nacional](https://www.ign.es), la foto aérea.',
          '[Mapterhorn](https://mapterhorn.com), el relieve. Usa la red de Cloudflare, que puede tratar datos fuera de la Unión Europea.',
        ],
        'Las demás páginas, incluida la ficha de cada ruta, no piden nada a terceros.',
      ]],
      ['Tus derechos', [
        `Si nos escribes, usaremos tu dirección solo para contestarte. Puedes pedir acceder a tus datos, corregirlos, borrarlos, limitar su uso u oponerte a él. Responsable: ${quen('pendiente de completar')}. Contacto: ${onde('pendiente de completar')}.`,
        'Si crees que no lo hacemos bien, puedes reclamar ante la [Agencia Española de Protección de Datos](https://www.aepd.es).',
      ]],
    ],
  },
  creditos: {
    titulo: 'Créditos',
    descricion: 'De dónde salen los mapas, las fotos aéreas, los caminos y la letra de ghamusinos.',
    entrada: 'Esta web existe gracias a datos que otros publican en abierto.',
    seccions: [
      ['Foto aérea', [
        `PNOA [CC-BY 4.0](${CCBY}.es) [scne.es](https://www.scne.es), del Instituto Geográfico Nacional. Ajustamos el color y completamos los huecos donde no hay foto.`,
        'La vista de la portada usa la foto PNOA 2023 servida por la Xunta de Galicia, CC-BY 4.0 scne.es, con edificios hechos a partir de la Dirección General del Catastro y alturas del lidar de la Xunta de Galicia.',
      ]],
      ['Relieve y altitudes', [
        '[© Mapterhorn](https://mapterhorn.com/attribution), que une datos abiertos de muchos países. En esta zona:',
        [
          `España: MDT02-cob2 2015-2021 y lidar 2022-2025, [CC-BY 4.0](${CCBY}.es) scne.es.`,
          'Portugal: Direção-Geral do Território, CC-BY 4.0.',
          'El resto: Copernicus GLO-30. © DLR e.V. 2010-2014 y © Airbus Defence and Space GmbH 2014-2018, facilitado bajo COPERNICUS por la Unión Europea y la ESA; todos los derechos reservados.',
        ],
        'Suavizamos las altitudes para calcular la subida: [así lo hacemos](/es/como-medimos).',
      ]],
      ['Caminos, fuentes y cumbres', ['[© colaboradores de OpenStreetMap](https://www.openstreetmap.org/copyright), bajo licencia ODbL. El trazado provisional está calculado sobre esos caminos.']],
      ['Historia', ['Cada texto lleva su fuente al lado, en la ficha de la ruta y en el vuelo.']],
      ['Dificultad', ['Usamos el método [MIDE](https://montanasegura.com). Las notas las ponemos nosotros.']],
      ['Letra y programas', ['Letra Archivo, de Omnibus-Type, con licencia SIL Open Font. El mapa funciona con [MapLibre GL JS](https://maplibre.org) y la web con Next.js y React.']],
    ],
  },
}

export const textosAvisos = { gl, es }
