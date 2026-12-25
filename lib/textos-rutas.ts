import { CORTES, type Filtro } from './clasificacion.ts'
import { num } from './formato.ts'
import type { Para, Tema } from './ruta.ts'

const [d1, d2] = CORTES.distancia.map((m) => num(m / 1000))
const [s1, s2] = CORTES.subida.map((m) => num(m))

const gl = {
  titulo: 'Rutas',
  tituloSeo: 'Rutas de senderismo e trail en Baiona · ghamusinos',
  descricion: 'Todas as rutas de Baiona, ordenadas por distancia, subida, esforzo e o que hai no camiño: costa, monte, historia, petróglifos e miradoiros.',
  entrada: 'Escolle pola distancia, a subida ou o que hai no camiño.',
  filtros: { tema: 'Que hai', para: 'Para', distancia: 'Distancia', subida: 'Subida', esforzo: 'Esforzo andando' } as Record<Filtro, string>,
  temas: { monte: 'Monte', costa: 'Costa', historia: 'Historia', petroglifos: 'Petróglifos', miradoiro: 'Miradoiro' } as Record<Tema, string>,
  para: { senderismo: 'Senderismo', trail: 'Trail' } as Record<Para, string>,
  distancia: { curta: `Ata ${d1} km`, media: `De ${d1} a ${d2} km`, longa: `Máis de ${d2} km` },
  subida: { pouca: `Ata ${s1} m`, media: `De ${s1} a ${s2} m`, moita: `Máis de ${s2} m` },
  esforzo: { baixo: 'Baixo, ata 3 h', medio: 'Medio, de 3 a 6 h', alto: 'Alto, máis de 6 h' },
  circular: 'Circular',
  andando: 'Andando',
  ficha: 'Ver a ficha',
  noKm: (km: string) => `no km ${km}`,
  etiquetas: 'Etiquetas',
  borrar: 'Quitar os filtros',
  mais: 'Distancia, subida e máis',
  conta: (n: number, s: number) => [n && (n === 1 ? '1 ruta' : `${n} rutas`), s && `${s} en preparación`].filter(Boolean).join(' e '),
  nada: 'Ningunha ruta cumpre todo iso.',
  nadaDetalle: 'Quita algún filtro e proba outra vez.',
  soSeguintes: 'Aínda non hai ningunha ruta rematada con iso, pero algunha vén de camiño.',
  preparacion: 'En preparación',
  preparacionDetalle: 'Terán distancia, subida e esforzo cando as gravemos no monte.',
  chan: 'O esforzo sae do tempo de marcha. A dificultade do chan aínda non serve para filtrar: hai que valorala no monte.',
  medimos: 'Como medimos',
}

const es: typeof gl = {
  titulo: 'Rutas',
  tituloSeo: 'Rutas de senderismo y trail en Baiona · ghamusinos',
  descricion: 'Todas las rutas de Baiona, ordenadas por distancia, subida, esfuerzo y lo que hay en el camino: costa, monte, historia, petroglifos y miradores.',
  entrada: 'Elige por la distancia, la subida o lo que hay en el camino.',
  filtros: { tema: 'Qué hay', para: 'Para', distancia: 'Distancia', subida: 'Subida', esforzo: 'Esfuerzo andando' },
  temas: { monte: 'Monte', costa: 'Costa', historia: 'Historia', petroglifos: 'Petroglifos', miradoiro: 'Mirador' },
  para: { senderismo: 'Senderismo', trail: 'Trail' },
  distancia: { curta: `Hasta ${d1} km`, media: `De ${d1} a ${d2} km`, longa: `Más de ${d2} km` },
  subida: { pouca: `Hasta ${s1} m`, media: `De ${s1} a ${s2} m`, moita: `Más de ${s2} m` },
  esforzo: { baixo: 'Bajo, hasta 3 h', medio: 'Medio, de 3 a 6 h', alto: 'Alto, más de 6 h' },
  circular: 'Circular',
  andando: 'Andando',
  ficha: 'Ver la ficha',
  noKm: (km) => `en el km ${km}`,
  etiquetas: 'Etiquetas',
  borrar: 'Quitar los filtros',
  mais: 'Distancia, subida y más',
  conta: (n, s) => [n && (n === 1 ? '1 ruta' : `${n} rutas`), s && `${s} en preparación`].filter(Boolean).join(' y '),
  nada: 'Ninguna ruta cumple todo eso.',
  nadaDetalle: 'Quita algún filtro y prueba otra vez.',
  soSeguintes: 'Aún no hay ninguna ruta terminada con eso, pero alguna viene de camino.',
  preparacion: 'En preparación',
  preparacionDetalle: 'Tendrán distancia, subida y esfuerzo cuando las grabemos en el monte.',
  chan: 'El esfuerzo sale del tiempo de marcha. La dificultad del suelo aún no sirve para filtrar: hay que valorarla en el monte.',
  medimos: 'Cómo medimos',
}

export const textosRutas = { gl, es }
