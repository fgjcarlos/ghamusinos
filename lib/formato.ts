// Chrome has no Galician number data and falls back to English; Spanish uses the same format.
export const num = (v: number, dec = 0) =>
  new Intl.NumberFormat('es', { minimumFractionDigits: dec, maximumFractionDigits: dec }).format(v)
export const km = (m: number) => `${num(m / 1000, 1)} km`
export const horas = (min: number) => `${Math.floor(Math.round(min) / 60)} h ${String(Math.round(min) % 60).padStart(2, '0')} min`
