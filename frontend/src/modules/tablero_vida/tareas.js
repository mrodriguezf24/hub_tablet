import { DIAS } from '../../core/fechas.js'

/** AAAA-MM-DD en hora local */
export const isoLocal = (d) => d.toLocaleDateString('sv-SE')

/**
 * Tareas pendientes de un día.
 * - Con fecha: ese día (las atrasadas cuentan en hoy).
 * - Sin fecha (Google Tasks): solo en hoy.
 * - Datos de ejemplo (sin 'fecha'): por nombre del día de la semana.
 */
export function tareasDelDia(tareas, fecha, esHoy) {
  const iso = isoLocal(fecha)
  const nombre = DIAS[fecha.getDay()]
  return tareas.filter((t) => {
    if (t.estado === 'hecha') return false
    if (t.fecha) return esHoy ? t.fecha <= iso : t.fecha === iso
    return t.dia ? t.dia === nombre : esHoy
  })
}
