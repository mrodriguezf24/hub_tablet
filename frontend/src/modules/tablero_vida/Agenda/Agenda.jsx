import DeparturesBoard from '../../../components/DeparturesBoard/DeparturesBoard.jsx'
import { fechaCorta } from '../../../core/fechas.js'

const COLUMNAS = [
  { key: 'hora', label: 'HORA', width: '6rem' },
  { key: 'evento', label: 'EVENTO' },
  { key: 'calendario', label: 'CALENDARIO', width: '8.75rem' },
  { key: 'estado', label: 'ESTADO', width: '9.375rem' },
]

const dos = (n) => String(n).padStart(2, '0')

/** Estado de un evento respecto a `ahora`: SALIÓ / AHORA / EN 78 MIN / EN 3 H 48 */
export function estadoEvento(e, ahora) {
  if (e.todo_el_dia) return { hora: 'DÍA', estado: 'HOY' }
  const hora = e.inicio.slice(11, 16)
  const inicio = new Date(e.inicio)
  const fin = new Date(e.fin)
  if (fin <= ahora) return { hora, estado: 'SALIÓ', state: 'dim' }
  if (inicio <= ahora) return { hora, estado: 'AHORA', state: 'hot' }
  const min = Math.ceil((inicio - ahora) / 60000)
  return { hora, estado: min < 60 ? `EN ${min} MIN` : `EN ${Math.floor(min / 60)} H ${dos(min % 60)}` }
}

/** Agenda de hoy como panel de salidas. `eventos` ya vienen filtrados por día y ordenados. */
export default function Agenda({ eventos, ahora, error, visibleRows, className, onSelect }) {
  const rows = eventos.map((e, i) => {
    const { hora, estado, state } = estadoEvento(e, ahora)
    return { id: e.inicio + e.titulo + i, state, onSelect: onSelect && e.id ? () => onSelect(e) : undefined, cells: { hora, evento: e.titulo, calendario: e.calendario ?? '', estado } }
  })
  return (
    <DeparturesBoard
      className={className}
      title="AGENDA"
      subtitle={<><span className="jp">予定 · </span>{fechaCorta(ahora)}</>}
      columns={COLUMNAS}
      rows={rows}
      visibleRows={visibleRows}
      message="Sin eventos hoy"
      error={error || undefined}
    />
  )
}
