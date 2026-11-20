import { MES_CORTO, diaCorto, fechaLarga } from '../../core/fechas.js'

const dos = (n) => String(n).padStart(2, '0')
const hhmm = (d) => `${dos(d.getHours())}:${dos(d.getMinutes())}`
const inicioDia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

/** Hora corta para la lista: "10:42" si es de hoy, "AYER", "MAR" esta semana, "12 NOV" antes. */
export function cuando(iso, ahora) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const dias = Math.round((inicioDia(ahora) - inicioDia(d)) / 86400000)
  if (dias <= 0) return hhmm(d)
  if (dias === 1) return 'AYER'
  if (dias < 7) return diaCorto(d.getDay())
  return `${d.getDate()} ${MES_CORTO[d.getMonth()]}`
}

/** "Jueves 19 de noviembre · 10:42" para el correo abierto. */
export function cuandoLargo(iso) {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : `${fechaLarga(d)} · ${hhmm(d)}`
}
