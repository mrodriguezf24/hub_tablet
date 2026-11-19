import DeparturesBoard from '../../../components/DeparturesBoard/DeparturesBoard.jsx'
import { diaCorto } from '../../../core/fechas.js'
import { isoLocal } from '../../tablero_vida/tareas.js'

const COLUMNAS = [
  { key: 'cuando', label: 'CUÁNDO', width: '10rem' },
  { key: 'evento', label: 'EVENTO' },
]

/** Próximos eventos que aún no han terminado (el que está en curso va resaltado). */
export default function Proximos({ eventos, ahora, visibleRows = 5 }) {
  const hoyISO = isoLocal(ahora)
  const vigentes = eventos
    .filter((e) => (e.todo_el_dia ? e.inicio.slice(0, 10) >= hoyISO : new Date(e.fin) > ahora))
    .slice(0, visibleRows)

  const rows = vigentes.map((e, i) => {
    const esHoy = e.inicio.slice(0, 10) === hoyISO
    const dia = esHoy ? '' : diaCorto(new Date(e.inicio.slice(0, 10) + 'T12:00:00').getDay()) + ' '
    const enCurso = !e.todo_el_dia && new Date(e.inicio) <= ahora
    return {
      id: e.inicio + e.titulo + i,
      state: enCurso ? 'hot' : undefined,
      cells: { cuando: enCurso ? 'AHORA' : dia + (e.todo_el_dia ? 'DÍA' : e.inicio.slice(11, 16)), evento: e.titulo },
    }
  })

  return (
    <DeparturesBoard
      title="PRÓXIMOS"
      subtitle="次 · EVENTOS"
      columns={COLUMNAS}
      rows={rows}
      visibleRows={visibleRows}
      message="Sin eventos próximos"
    />
  )
}
