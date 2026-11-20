import BarraDia from '../../../components/BarraDia/BarraDia.jsx'
import Panel from '../../../components/Panel/Panel.jsx'
import SegmentDisplay from '../../../components/SegmentDisplay/SegmentDisplay.jsx'
import { fechaKanji, fechaLarga, fraccionDia } from '../../../core/fechas.js'
import Sonando, { hayMusica } from '../../musica/Sonando.jsx'
import { useMusica } from '../../musica/useMusica.js'
import Pendientes from '../../tablero_vida/Pendientes/Pendientes.jsx'
import Proximos from './Proximos.jsx'
import './VistaAmbiente.css'

const dos = (n) => String(n).padStart(2, '0')

/**
 * Modo ambiente: la tablet encendida de noche. Mismo lenguaje que el resto del hub
 * (paneles, siete segmentos, filas LED), pero tenue y sin elementos que parpadeen.
 */
export default function VistaAmbiente({ ahora, eventos, tareas, clima, onDespertar }) {
  const musica = useMusica(10000)
  const suena = hayMusica(musica.d)
  const hhmm = `${dos(ahora.getHours())}:${dos(ahora.getMinutes())}`
  // Desplazamiento mínimo cada minuto para no dejar siempre el mismo píxel encendido
  const desplazo = { transform: `translate(${(ahora.getMinutes() % 5) * 4 - 8}px, ${(ahora.getMinutes() % 3) * 4 - 4}px)` }

  return (
    <div
      className="amb"
      role="button"
      tabIndex={0}
      aria-label="Salir del modo ambiente"
      onPointerDown={onDespertar}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onDespertar() }}
    >
      <div className="amb__contenido" style={desplazo}>
        <div className="amb__tira" aria-hidden="true">
          <span className="amb__marca"><span className="amb__franja" />HUB PERSONAL <span className="amb__jp">個人ハブ</span></span>
          <span>TOCA PARA DESPERTAR</span>
        </div>

        <div className="amb__fila">
          <Panel hazard className="amb__reloj">
            <div className="amb__reloj-cuerpo">
              <div className="amb__cab">
                <span>HORA LOCAL <span className="amb__jp">現在時刻</span></span>
                <span className="amb__fecha">{fechaLarga(ahora)}</span>
              </div>

              <div className="amb__digitos">
                <SegmentDisplay value={hhmm} size="min(13rem, 30vh)" split label={hhmm} />
              </div>

              <div className="amb__pie">
                <div className="amb__linea">
                  <span className="amb__kanji" aria-hidden="true">{fechaKanji(ahora)}</span>
                  {clima?.actual && <span className="amb__clima">{Math.round(clima.actual.temperatura)}° · {clima.actual.descripcion}</span>}
                </div>
                <BarraDia fraccion={fraccionDia(ahora)} />
              </div>
            </div>
          </Panel>

          <div className="amb__listas">
            <Sonando d={musica.d} progreso={musica.progreso} />
            <Proximos eventos={eventos} ahora={ahora} visibleRows={suena ? 4 : 5} />
            <Pendientes tareas={tareas} ahora={ahora} visibleRows={suena ? 3 : 4} />
          </div>
        </div>
      </div>
    </div>
  )
}
