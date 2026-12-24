import fondoPetroglifos from '@/data/rutas/petroglifos/fondo.json'
import petroglifos from '@/data/rutas/petroglifos/ruta.json'
import type { Ruta } from './ruta.ts'

export const rutas = [{ ...petroglifos, fondo: fondoPetroglifos } as unknown as Ruta]
