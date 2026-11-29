import BarraDia from '../../../components/BarraDia/BarraDia.jsx'
import Panel from '../../../components/Panel/Panel.jsx'
import SegmentDisplay from '../../../components/SegmentDisplay/SegmentDisplay.jsx'
import { fechaKanji, fechaLarga, fraccionDia } from '../../../core/fechas.js'
import RelojModos from '../relojes/RelojModos.jsx'
import './Reloj.css'

const dos = (n) => String(n).padStart(2, '0')

/** Cara "Reloj": hora, segundos, fecha y barra del día transcurrido. */
function CaraReloj({ ahora }) {
  const hhmm = `${dos(ahora.getHours())}:${dos(ahora.getMinutes())}`
  const pct = fraccionDia(ahora)

  return (
    <>
      <div className="reloj__cuerpo">
        <div className="reloj__cabecera">
          <span>HORA LOCAL <span className="reloj__kanji">現在時刻</span></span>
          <span className="reloj__fecha">{fechaLarga(ahora)}</span>
        </div>

        <div className="reloj__digitos">
          <SegmentDisplay value={hhmm} size="10.625rem" split label={`${hhmm}, ${fechaLarga(ahora)}`} />
          <SegmentDisplay value={dos(ahora.getSeconds())} size="5rem" gap={0.1} label={`${ahora.getSeconds()} segundos`} />
          {/* Titular en texto: solo lo muestran los temas tipográficos (periodico); el resto usa los siete segmentos */}
          <span className="reloj__texto" aria-hidden="true">{hhmm}<small>{dos(ahora.getSeconds())}</small></span>
        </div>

        <BarraDia fraccion={pct} className="reloj__dia" />
      </div>

      <div className="reloj__kanji-fecha" aria-hidden="true">{fechaKanji(ahora)}</div>
    </>
  )
}

/**
 * Panel del reloj. El marco (franja, tornillos) es fijo; dentro, un carrusel en bucle con el reloj,
 * la alarma, la hora mundial, el cronómetro, el temporizador y el pomodoro.
 */
export default function Reloj({ ahora, relojes }) {
  return (
    <Panel hazard className="reloj" aria-label="Relojes">
      <RelojModos reloj={<CaraReloj ahora={ahora} />} relojes={relojes} ahora={ahora} escala="compacta" />
    </Panel>
  )
}
