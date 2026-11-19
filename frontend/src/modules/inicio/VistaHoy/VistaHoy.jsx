import Reloj from '../Reloj/Reloj.jsx'
import Clima from '../Clima/Clima.jsx'
import Agenda from '../../tablero_vida/Agenda/Agenda.jsx'
import Pendientes from '../../tablero_vida/Pendientes/Pendientes.jsx'
import './VistaHoy.css'

/** Vista Hoy: reloj y clima arriba; Agenda y Pendientes abajo. */
export default function VistaHoy({ ahora, eventosHoy, eventosError, tareas, tareasError, clima, climaError, onToggleFullscreen }) {
  return (
    <main className="hoy">
      <div className="hoy__sup">
        <Reloj ahora={ahora} onToggle={onToggleFullscreen} />
        <Clima clima={clima} error={climaError} />
      </div>
      <div className="hoy__inf">
        <Agenda className="hoy__agenda" eventos={eventosHoy} ahora={ahora} error={eventosError} />
        <Pendientes className="hoy__pendientes" tareas={tareas} ahora={ahora} error={tareasError} />
      </div>
    </main>
  )
}
