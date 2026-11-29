import FlipDigitos from '../../../components/FlipDigitos/FlipDigitos.jsx'
import { diaCorto, fechaLarga } from '../../../core/fechas.js'
import { isoLocal } from '../../tablero_vida/tareas.js'
import './VistaAmbienteFlip.css'

const dos = (n) => String(n).padStart(2, '0')

/**
 * Modo ambiente del tema flip: la tablet encendida de noche. Solo el reloj a pantalla completa,
 * la fecha, el tiempo y el siguiente evento. Tocar la pantalla despierta el hub.
 */
export default function VistaAmbienteFlip({ ahora, eventos, clima, onDespertar }) {
  const hhmm = `${dos(ahora.getHours())}${dos(ahora.getMinutes())}`
  // Desplazamiento mínimo cada minuto para no dejar siempre el mismo píxel encendido
  const desplazo = { transform: `translate(${(ahora.getMinutes() % 5) * 4 - 8}px, ${(ahora.getMinutes() % 3) * 4 - 4}px)` }

  const proximo = eventos.find((e) => !e.todo_el_dia && new Date(e.inicio) > ahora)
  const falta = proximo ? Math.ceil((new Date(proximo.inicio) - ahora) / 60000) : null
  const esHoy = proximo && proximo.inicio.slice(0, 10) === isoLocal(ahora)
  const dia = proximo && !esHoy ? diaCorto(new Date(proximo.inicio.slice(0, 10) + 'T12:00:00').getDay()) + ' ' : ''
  const actual = clima?.actual

  return (
    <div
      className="af"
      role="button"
      tabIndex={0}
      aria-label="Salir del modo ambiente"
      onPointerDown={onDespertar}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onDespertar() }}
    >
      <div className="af__contenido" style={desplazo}>
        <header className="af__cab">
          <p className="af__fecha">{fechaLarga(ahora)}</p>
          <div className="af__der">
            {actual && <span className="af__clima">{Math.round(actual.temperatura)} °C · {actual.descripcion}</span>}
            <span className="af__salir" aria-hidden="true">Toca para salir</span>
          </div>
        </header>

        <div className="af__reloj" role="img" aria-label={`Son las ${hhmm.slice(0, 2)}:${hhmm.slice(2)}`}>
          <FlipDigitos value={hhmm.slice(0, 2)} size="var(--af-reloj)" gap="0.03em" label="" />
          <span className="af__puntos" aria-hidden="true"><i /><i /></span>
          <FlipDigitos value={hhmm.slice(2)} size="var(--af-reloj)" gap="0.03em" label="" />
        </div>

        <footer className="af__pie">
          <div className="af__seg" aria-hidden="true"><i style={{ width: `${(ahora.getSeconds() / 60) * 100}%` }} /></div>
          <p className="af__evento">
            {proximo
              ? <><span><b>{proximo.titulo}</b> {dia}a las {proximo.inicio.slice(11, 16)}</span>{falta < 1440 && <span className="af__falta">En {Math.floor(falta / 60)} h {falta % 60} min</span>}</>
              : <span>Sin eventos próximos</span>}
          </p>
        </footer>
      </div>
    </div>
  )
}
