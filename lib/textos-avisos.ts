import titular from '../data/titular.json' with { type: 'json' }
import type { Lingua } from './ruta.ts'

/** Pages of notices, in the order of the footer. Their address is the same in both languages. */
export const PAXINAS = ['seguridade', 'coidado', 'legal', 'privacidade', 'creditos'] as const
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
const FAUNA = 'https://www.xunta.gal/gl/notas-de-prensa/-/nova/021930/xunta-destaca-papel-dos-centros-galegos-recuperacion-fauna-silvestre-atencion'
const LEI_NATUREZA = 'https://www.boe.es/buscar/act.php?id=BOE-A-2007-21490'
const LEI_PATRIMONIO = 'https://www.boe.es/buscar/act.php?id=BOE-A-2016-5942'
const CCBYSA = 'https://creativecommons.org/licenses/by-sa/4.0/deed'
const CCBY = 'https://creativecommons.org/licenses/by/4.0/deed'

const gl: Textos = {
  seguridade: {
    titulo: 'Antes de saír ao monte',
    descricion: 'Emerxencias, tempo, risco de incendio e batidas: o que hai que mirar antes de facer unha ruta en Baiona.',
    entrada: 'Cinco minutos de comprobacións antes de saír. Se algo non cadra, o monte segue aí mañá.',
    seccions: [
      ['Vas pola túa conta', [
        'Estas rutas non son oficiais nin están homologadas, e ninguén as vixía nin as mantén para ti. Facelas non che dá ningún seguro.',
        'Un camiño cambia: o que hoxe está limpo mañá pode estar cortado, cuberto de maleza ou caído. Ti decides se saes, por onde e cando dar a volta, e cada persoa responde de si mesma e do que fai.',
      ]],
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
        `Mira a [predición da AEMET para Baiona](${AEMET('gl')}) e se hai algún aviso activo: a ficha de cada ruta ensina as dúas cousas. Tamén podes consultar [MeteoGalicia](https://www.meteogalicia.gal).`,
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
        'Non te achegues ao gando nin aos cabalos soltos, e menos se hai crías. [Así se coida o monte](/gl/coidado).',
        'O que lés aquí pode ter cambiado. Se o monte di outra cousa, faille caso ao monte.',
      ]],
    ],
  },
  coidado: {
    titulo: 'Coidar o monte',
    descricion: 'Como pasar polo monte de Baiona sen deixar pegada: lixo, animais, plantas, petróglifos e veciñanza.',
    entrada: 'Que ninguén note que pasaches. E se pode quedar mellor do que o atopaches, mellor.',
    seccions: [
      ['O lixo volve contigo', [
        'Todo o que sobe, baixa: tamén as mondas, os panos de papel, as cabichas e os envoltorios dos xeles. No monte non hai quen os recolla.',
        'Leva unha bolsa de máis e recolle o que atopes no camiño. Cristais rotos, bidóns ou xiringas non os toques: apunta onde están e avisa ao Concello.',
        'Se tes que facer as túas necesidades, afástate do camiño e da auga, entérraas e leva o papel contigo.',
      ]],
      ['Os animais', [
        `Míraos de lonxe, sen berros nin música, e non lles deas de comer. Molestar aos animais silvestres á mantenta [está prohibido](${LEI_NATUREZA}), e tamén tocar os niños, aínda que estean baleiros.`,
        'Leva o can atado: espanta as crías, o gando e os cabalos que andan soltos.',
        `Se atopas un animal silvestre ferido, [non o toques e chama ao 112](${FAUNA}).`,
      ]],
      ['O camiño e as plantas', [
        'Vai polo camiño, aínda que haxa lama. Os atallos abren regos que a chuvia fai máis grandes.',
        'Non arrinques plantas, non graves nas árbores e deixa as pedras onde están. Tampouco fagas montes de pedras: despistan a quen vén detrás e deixan sen abrigo a quen vive debaixo.',
        'Non fagas lume en ningunha época do ano.',
      ]],
      ['O patrimonio', [
        `Os petróglifos levan uns 4.000 anos aí. Non os pises, non os toques, non os marques con xiz nin os molles para velos mellor: vense mellor co sol baixo. A lei protexe [todos os lugares con arte rupestre](${LEI_PATRIMONIO}).`,
        'Non te subas aos cruceiros nin aos muros vellos, nin movas as súas pedras.',
        `Se atopas algo que parece antigo, déixao onde está e avisa axiña á Xunta: [a lei obriga a comunicalo](${LEI_PATRIMONIO}). Non publiques o sitio exacto.`,
      ]],
      ['A xente de aquí', [
        'Moito monte ten dono, e boa parte é das comunidades veciñais. Deixa as cancelas como as atopaches e non entres nas fincas.',
        'Aparca sen tapar pistas nin entradas: por aí pasan os tractores e os bombeiros.',
        'Se vas correndo, baixa o ritmo e saúda ao cruzarte con quen camiña ou vai a cabalo.',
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
      ['Non son rutas oficiais', [
        'ghamusinos non é un organismo público, nin unha federación, nin unha empresa de guías. As rutas que publicamos non están homologadas nin as sinalizamos nin as mantemos nós.',
        'Isto non é unha actividade organizada: ninguén te acompaña nin te espera, e a web non inclúe ningún seguro de accidentes, de rescate nin de responsabilidade civil. Se queres ir con seguro, tes que contratalo ti.',
      ]],
      ['Cada persoa responde de si mesma', [
        'Se fas unha ruta, vas baixo a túa responsabilidade. Decides ti se estás en condicións, se o tempo acompaña, que material levas e cando dar a volta. Se vas con menores ou con outra xente ao teu cargo, tamén respondes de decidir por eles.',
        'Tamén respondes dos danos que causes a outras persoas, a animais, a fincas ou ao patrimonio.',
        'Na medida en que a lei o permite, ghamusinos non responde dos accidentes, das perdas nin dos danos que poidan ocorrer ao facer unha ruta ou por fiarse do que se publica aquí.',
        'Antes de saír, le [o que hai que comprobar](/gl/seguridade).',
      ]],
      ['O camiño cambia', [
        'A información é orientativa e vale para o día en que se recolleu. Cada páxina di o que está sen comprobar.',
        'Despois, un camiño pode cortarse, pecharse, cubrirse de maleza, caer nun temporal ou cambiar de dono. Non garantimos que estea aberto, que sexa seguro nin que siga como o contamos, nin nos comprometemos a actualizalo.',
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
        'Non che pedimos ningún dato nin a túa localización.',
        'Non hai publicidade nin seguimento doutras empresas. A letra e os debuxos sérvense desde esta mesma web.',
      ]],
      ['O que ocorre ao abrir unha páxina', [
        'Para mandarche a páxina, o servidor recibe o enderezo IP da túa conexión, como calquera web. Úsase só para iso e non gardamos un rexistro de visitas.',
        'A base legal é o interese lexítimo en que a web funcione.',
      ]],
      ['O que gardas ti', [
        'No teu dispositivo só se garda algo se tocas «Gardar no móbil» na ficha dunha ruta. Son as páxinas e o mapa desa ruta, para vela sen cobertura.',
        'Non sae do teu dispositivo. Podes ver canto ocupa e borralo en [rutas gardadas](/gl/gardadas).',
      ]],
      ['O mapa en 3D', [
        'Ao abrir o voo, o teu navegador pide o mapa directamente a dous servizos. Reciben o teu enderezo IP e que zona do mapa estás a ver:',
        [
          '[Instituto Geográfico Nacional](https://www.ign.es), a foto aérea.',
          '[Mapterhorn](https://mapterhorn.com), o relevo. Usa a rede de Cloudflare, que pode tratar datos fóra da Unión Europea.',
        ],
        'As demais páxinas, incluída a ficha de cada ruta, non piden nada a terceiros. A previsión do tempo pídea o noso servidor, sen dicir quen a mira.',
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
      ['Mapa topográfico', [`Mapa Topográfico Nacional, [CC BY 4.0](${CCBY}.gl) [ign.es](https://www.ign.es). Recortámolo arredor de cada ruta e debuxamos a liña por riba.`]],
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
      ['O tempo', [
        'Previsión: © [AEMET](https://www.aemet.es/es/nota_legal). Resumímola por mañás e tardes e calculamos a temperatura do punto máis alto.',
        `Avisos: [MeteoGalicia](https://www.meteogalicia.gal), Xunta de Galicia, [CC BY-SA 4.0](${CCBYSA}.gl).`,
      ]],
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
      ['Vas por tu cuenta', [
        'Estas rutas no son oficiales ni están homologadas, y nadie las vigila ni las mantiene para ti. Hacerlas no te da ningún seguro.',
        'Un camino cambia: lo que hoy está limpio mañana puede estar cortado, cubierto de maleza o caído. Tú decides si sales, por dónde y cuándo dar la vuelta, y cada persona responde de sí misma y de lo que hace.',
      ]],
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
        `Mira la [predicción de la AEMET para Baiona](${AEMET('es')}) y si hay algún aviso activo: la ficha de cada ruta enseña las dos cosas. También puedes consultar [MeteoGalicia](https://www.meteogalicia.gal).`,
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
        'No te acerques al ganado ni a los caballos sueltos, y menos si hay crías. [Así se cuida el monte](/es/coidado).',
        'Lo que lees aquí puede haber cambiado. Si el monte dice otra cosa, hazle caso al monte.',
      ]],
    ],
  },
  coidado: {
    titulo: 'Cuidar el monte',
    descricion: 'Cómo pasar por el monte de Baiona sin dejar huella: basura, animales, plantas, petroglifos y vecindario.',
    entrada: 'Que nadie note que has pasado. Y si puede quedar mejor de lo que lo encontraste, mejor.',
    seccions: [
      ['La basura vuelve contigo', [
        'Todo lo que sube, baja: también las mondas, los pañuelos de papel, las colillas y los envoltorios de los geles. En el monte no hay quien los recoja.',
        'Lleva una bolsa de más y recoge lo que encuentres en el camino. Cristales rotos, bidones o jeringuillas no los toques: apunta dónde están y avisa al Ayuntamiento.',
        'Si tienes que hacer tus necesidades, aléjate del camino y del agua, entiérralas y llévate el papel.',
      ]],
      ['Los animales', [
        `Míralos de lejos, sin gritos ni música, y no les des de comer. Molestar a los animales silvestres a propósito [está prohibido](${LEI_NATUREZA}), y también tocar los nidos, aunque estén vacíos.`,
        'Lleva el perro atado: espanta a las crías, al ganado y a los caballos que andan sueltos.',
        `Si encuentras un animal silvestre herido, [no lo toques y llama al 112](${FAUNA}).`,
      ]],
      ['El camino y las plantas', [
        'Ve por el camino, aunque haya barro. Los atajos abren surcos que la lluvia hace más grandes.',
        'No arranques plantas, no grabes en los árboles y deja las piedras donde están. Tampoco hagas montones de piedras: despistan a quien viene detrás y dejan sin refugio a quien vive debajo.',
        'No hagas fuego en ninguna época del año.',
      ]],
      ['El patrimonio', [
        `Los petroglifos llevan unos 4.000 años ahí. No los pises, no los toques, no los marques con tiza ni los mojes para verlos mejor: se ven mejor con el sol bajo. La ley protege [todos los lugares con arte rupestre](${LEI_PATRIMONIO}).`,
        'No te subas a los cruceros ni a los muros viejos, ni muevas sus piedras.',
        `Si encuentras algo que parece antiguo, déjalo donde está y avisa enseguida a la Xunta: [la ley obliga a comunicarlo](${LEI_PATRIMONIO}). No publiques el sitio exacto.`,
      ]],
      ['La gente de aquí', [
        'Mucho monte tiene dueño, y buena parte es de las comunidades vecinales. Deja las cancelas como las encontraste y no entres en las fincas.',
        'Aparca sin tapar pistas ni entradas: por ahí pasan los tractores y los bomberos.',
        'Si vas corriendo, baja el ritmo y saluda al cruzarte con quien camina o va a caballo.',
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
      ['No son rutas oficiales', [
        'ghamusinos no es un organismo público, ni una federación, ni una empresa de guías. Las rutas que publicamos no están homologadas ni las señalizamos ni las mantenemos nosotros.',
        'Esto no es una actividad organizada: nadie te acompaña ni te espera, y la web no incluye ningún seguro de accidentes, de rescate ni de responsabilidad civil. Si quieres ir con seguro, tienes que contratarlo tú.',
      ]],
      ['Cada persona responde de sí misma', [
        'Si haces una ruta, la haces bajo tu responsabilidad. Decides tú si estás en condiciones, si el tiempo acompaña, qué material llevas y cuándo dar la vuelta. Si vas con menores o con otra gente a tu cargo, también respondes de decidir por ellos.',
        'También respondes de los daños que causes a otras personas, a animales, a fincas o al patrimonio.',
        'En la medida en que la ley lo permite, ghamusinos no responde de los accidentes, las pérdidas ni los daños que puedan ocurrir al hacer una ruta o por fiarse de lo que se publica aquí.',
        'Antes de salir, lee [lo que hay que comprobar](/es/seguridade).',
      ]],
      ['El camino cambia', [
        'La información es orientativa y vale para el día en que se recogió. Cada página dice lo que está sin comprobar.',
        'Después, un camino puede cortarse, cerrarse, cubrirse de maleza, caer en un temporal o cambiar de dueño. No garantizamos que esté abierto, que sea seguro ni que siga como lo contamos, ni nos comprometemos a actualizarlo.',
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
        'No te pedimos ningún dato ni tu localización.',
        'No hay publicidad ni seguimiento de otras empresas. La letra y los dibujos se sirven desde esta misma web.',
      ]],
      ['Lo que ocurre al abrir una página', [
        'Para mandarte la página, el servidor recibe la dirección IP de tu conexión, como cualquier web. Se usa solo para eso y no guardamos un registro de visitas.',
        'La base legal es el interés legítimo en que la web funcione.',
      ]],
      ['Lo que guardas tú', [
        'En tu dispositivo solo se guarda algo si tocas «Guardar en el móvil» en la ficha de una ruta. Son las páginas y el mapa de esa ruta, para verla sin cobertura.',
        'No sale de tu dispositivo. Puedes ver cuánto ocupa y borrarlo en [rutas guardadas](/es/gardadas).',
      ]],
      ['El mapa en 3D', [
        'Al abrir el vuelo, tu navegador pide el mapa directamente a dos servicios. Reciben tu dirección IP y qué zona del mapa estás viendo:',
        [
          '[Instituto Geográfico Nacional](https://www.ign.es), la foto aérea.',
          '[Mapterhorn](https://mapterhorn.com), el relieve. Usa la red de Cloudflare, que puede tratar datos fuera de la Unión Europea.',
        ],
        'Las demás páginas, incluida la ficha de cada ruta, no piden nada a terceros. La previsión del tiempo la pide nuestro servidor, sin decir quién la mira.',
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
      ['Mapa topográfico', [`Mapa Topográfico Nacional, [CC BY 4.0](${CCBY}.es) [ign.es](https://www.ign.es). Lo recortamos alrededor de cada ruta y dibujamos la línea encima.`]],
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
      ['El tiempo', [
        'Previsión: © [AEMET](https://www.aemet.es/es/nota_legal). La resumimos por mañanas y tardes y calculamos la temperatura del punto más alto.',
        `Avisos: [MeteoGalicia](https://www.meteogalicia.gal), Xunta de Galicia, [CC BY-SA 4.0](${CCBYSA}.es).`,
      ]],
      ['Historia', ['Cada texto lleva su fuente al lado, en la ficha de la ruta y en el vuelo.']],
      ['Dificultad', ['Usamos el método [MIDE](https://montanasegura.com). Las notas las ponemos nosotros.']],
      ['Letra y programas', ['Letra Archivo, de Omnibus-Type, con licencia SIL Open Font. El mapa funciona con [MapLibre GL JS](https://maplibre.org) y la web con Next.js y React.']],
    ],
  },
}

export const textosAvisos = { gl, es }
