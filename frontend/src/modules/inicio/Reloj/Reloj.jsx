import BarraDia from '../../../components/BarraDia/BarraDia.jsx'
import Panel from '../../../components/Panel/Panel.jsx'
import SegmentDisplay from '../../../components/SegmentDisplay/SegmentDisplay.jsx'
import { fechaKanji, fechaLarga, fraccionDia } from '../../../core/fechas.js'
import './Reloj.css'

const dos = (n) => String(n).padStart(2, '0')

/**
 * Panel del reloj. Si recibe `onToggle` (pantalla completa) todo el panel es un botón táctil.
 */
export default function Reloj({ ahora, onToggle }) {
  const hhmm = `${dos(ahora.getHours())}:${dos(ahora.getMinutes())}`
  const pct = fraccionDia(ahora)
  const accion = onToggle
    ? {
        role: 'button',
        tabIndex: 0,
        onClick: onToggle,
        onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle() } },
      }
    : {}

  return (
    <Panel
      hazard
      className={'reloj' + (onToggle ? ' reloj--tactil' : '')}
      aria-label={`Reloj: ${hhmm}, ${fechaLarga(ahora)}${onToggle ? '. Toca para alternar pantalla completa' : ''}`}
      {...accion}
    >
      <div className="reloj__cuerpo">
        <div className="reloj__cabecera">
          <span>HORA LOCAL <span className="reloj__kanji">現在時刻</span></span>
          <span className="reloj__fecha">{fechaLarga(ahora)}</span>
        </div>

        <div className="reloj__digitos">
          <SegmentDisplay value={hhmm} size="10.625rem" split label={hhmm} />
          <SegmentDisplay value={dos(ahora.getSeconds())} size="5rem" gap={0.1} label={`${ahora.getSeconds()} segundos`} />
        </div>

        <BarraDia fraccion={pct} className="reloj__dia" />
      </div>

      <div className="reloj__kanji-fecha" aria-hidden="true">{fechaKanji(ahora)}</div>
    </Panel>
  )
}
