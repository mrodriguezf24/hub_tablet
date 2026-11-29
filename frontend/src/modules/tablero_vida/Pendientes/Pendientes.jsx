import DeparturesBoard from '../../../components/DeparturesBoard/DeparturesBoard.jsx'
import { DIAS, diaCorto } from '../../../core/fechas.js'

const COLUMNAS = [
  { key: 'prio', label: 'PRIO.', width: '6rem' },
  { key: 'tarea', label: 'TAREA' },
  { key: 'vence', label: 'VENCE', width: '5.5rem' },
]

const ORDEN_PRIO = { alta: 0, media: 1, baja: 2 }
const DIA_MS = 86400000

/**
 * Días hasta el vencimiento (0 = hoy; negativo = atrasada).
 * Con fecha: esa fecha. Con nombre de día (datos de ejemplo): su próxima aparición.
 * Sin ninguno (Google Tasks sin fecha): hoy.
 */
export function diasHastaVencer(t, ahora) {
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate())
  if (t.fecha) return Math.round((new Date(t.fecha + 'T00:00:00') - hoy) / DIA_MS)
  const dia = DIAS.indexOf(t.dia)
  return dia < 0 ? 0 : (dia - hoy.getDay() + 7) % 7
}

function venceTexto(t, dias, ahora) {
  if (dias < 0) {
    const [, m, d] = t.fecha.split('-')
    return { text: `${d}/${m}`, tone: 'high' } // atrasada
  }
  if (dias === 0) return 'HOY'
  if (dias === 1) return 'MAÑ'
  if (dias < 7) return diaCorto((ahora.getDay() + dias) % 7)
  const f = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + dias)
  return `${String(f.getDate()).padStart(2, '0')}/${String(f.getMonth() + 1).padStart(2, '0')}`
}

/** Tareas pendientes como panel de salidas: primero lo que vence antes, y a igual día, lo más prioritario. */
export default function Pendientes({ tareas, ahora, error, visibleRows, className, onSelect }) {
  const lista = tareas
    .filter((t) => t.estado !== 'hecha')
    .map((t) => ({ t, dias: diasHastaVencer(t, ahora) }))
    .sort((a, b) => a.dias - b.dias || (ORDEN_PRIO[a.t.prioridad] ?? 1) - (ORDEN_PRIO[b.t.prioridad] ?? 1))

  const paraHoy = lista.filter((x) => x.dias <= 0).length
  const rows = lista.map(({ t, dias }, i) => {
    const prio = String(t.prioridad ?? 'media')
    return {
      id: t.tarea + (t.fecha || t.dia || '') + i,
      state: prio === 'baja' ? 'dim' : undefined,
      onSelect: onSelect && t.id ? () => onSelect(t) : undefined, // tocar = marcar como hecha
      cells: {
        prio: prio === 'alta' ? { text: 'ALTA', tone: 'high' } : prio.toUpperCase(),
        tarea: t.tarea,
        vence: venceTexto(t, dias, ahora),
      },
    }
  })

  return (
    <DeparturesBoard
      className={className}
      title="PENDIENTES"
      subtitle={<><span className="jp">作業 · </span>{`${paraHoy} PARA HOY`}</>}
      columns={COLUMNAS}
      rows={rows}
      visibleRows={visibleRows}
      message="Todo al día"
      error={error || undefined}
    />
  )
}
