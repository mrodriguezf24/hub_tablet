import { memo, useEffect, useRef, useState } from 'react'
import SegmentDisplay from '../SegmentDisplay/SegmentDisplay.jsx'
import { useMovimientoReducido } from '../../core/useMovimientoReducido.js'
import { sonar } from '../../core/sonidos.js'
import { NIVELES, nivelDe } from './urgencia.js'
import './AlarmScreen.css'

const CELDAS = 30
const PAPEL_NIVEL = ['alarma-reposo', 'alarma-aviso', 'alarma-urgente', 'alarma-critico']
const dos = (n) => String(n).padStart(2, '0')


const Barra = memo(function Barra({ llenas }) {
  return (
    <div className="alarm__barra" aria-hidden="true">
      {Array.from({ length: CELDAS }, (_, i) => <div key={i} className={'alarm__celda' + (i < llenas ? ' is-on' : '')} />)}
    </div>
  )
})

/**
 * Pantalla completa de alarma con cuenta regresiva mm:ss.cc en siete segmentos.
 *
 * alarma:       { id, titulo, inicio }  (inicio = fecha/hora local ISO)
 * umbrales:     { aviso, urgente, critico } en minutos
 * ventanaMin:   minutos que representa la barra completa (alarm.show_before_minutes)
 * posponerMin:  minutos que añade "Posponer"
 */
export default function AlarmScreen({ alarma, umbrales, ventanaMin = 30, posponerMin = 5, onPosponer, onApagar }) {
  const objetivo = new Date(alarma.inicio).getTime()
  const reducido = useMovimientoReducido()
  const [ahoraMs, setAhoraMs] = useState(() => Date.now())

  // Centésimas con requestAnimationFrame; con movimiento reducido, una vez por segundo y sin centésimas
  useEffect(() => {
    if (reducido) {
      const id = setInterval(() => setAhoraMs(Date.now()), 1000)
      return () => clearInterval(id)
    }
    let raf
    const tick = () => { setAhoraMs(Date.now()); raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [reducido])

  const restanteMs = Math.max(0, objetivo - ahoraMs)
  const min = Math.min(99, Math.floor(restanteMs / 60000))
  const seg = Math.floor(restanteMs / 1000) % 60
  const cent = Math.floor((restanteMs % 1000) / 10)
  const nivel = nivelDe(restanteMs / 1000, umbrales)
  const llenas = Math.ceil(Math.min(1, restanteMs / (ventanaMin * 60000)) * CELDAS)
  const programada = alarma.inicio.slice(11, 16)

  // Sonido: el papel del nivel actual (urgente y crítico en bucle). Una alarma con aviso previo (reloj u hábito) empieza
  // con el aviso previo, y solo suena en bucle desde urgente; el resto suena desde el primer nivel.
  const primera = useRef(true)
  useEffect(() => {
    const primero = primera.current
    primera.current = false
    if (primero && alarma.origen) {
      sonar('aviso-previo')
      if (nivel < 2) return undefined
    }
    return sonar(PAPEL_NIVEL[nivel])
  }, [nivel]) // eslint-disable-line react-hooks/exhaustive-deps

  const botonApagar = useRef(null)
  useEffect(() => { botonApagar.current?.focus() }, [])

  return (
    <div
      className={`alarm alarm--${NIVELES[nivel].id}`}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="alarm-titulo"
    >
      <div className="alarm__interior">
        <header className="alarm__cab">
          <div className="alarm__marca">
            <div className="alarm__sello" aria-hidden="true">警</div>
            <div>
              <div className="alarm__activa">ALARMA ACTIVA</div>
              <div className="alarm__jp" aria-hidden="true">警報</div>
            </div>
          </div>
          <span className="alarm__hora">PROGRAMADA PARA LAS {programada}</span>
        </header>

        <h1 id="alarm-titulo" className="alarm__titulo">{alarma.titulo}</h1>

        <div>
          <div className="alarm__cuenta">
            <SegmentDisplay
              value={`${dos(min)}:${dos(seg)}`}
              size="18.125rem"
              gap={0.062}
              split
              on="var(--alarm-core)"
              off="var(--alarm-off)"
              label={`${min} minutos ${seg} segundos`}
            />
            {!reducido && (
              <div aria-hidden="true">
                <SegmentDisplay value={`.${dos(cent)}`} size="8.75rem" gap={0.086} glow on="var(--alarm-core)" off="var(--alarm-off)" />
              </div>
            )}
          </div>
          <div className="alarm__restante">
            <span className="alarm__rotulo">TIEMPO RESTANTE</span>
            <Barra llenas={llenas} />
          </div>
        </div>

        <footer className="alarm__pie">
          <ol className="alarm__niveles" aria-label="Nivel de urgencia">
            {NIVELES.map((n, i) => (
              <li
                key={n.id}
                className={'alarm__nivel ' + (i < nivel ? 'is-pasado' : i === nivel ? 'is-activo' : 'is-futuro')}
                aria-current={i === nivel ? 'true' : undefined}
              >
                <span className="alarm__nivel-txt">{n.label}</span>
                <span className="alarm__nivel-jp" aria-hidden="true">{n.jp}</span>
              </li>
            ))}
          </ol>
          <div className="alarm__botones">
            <button type="button" className="alarm__btn alarm__btn--sec" onClick={onPosponer}>Posponer {posponerMin} min</button>
            <button type="button" className="alarm__btn alarm__btn--pri" onClick={onApagar} ref={botonApagar}>Apagar alarma</button>
          </div>
        </footer>
      </div>

      <div className="alarm__sr" aria-live="assertive">{`Alarma: ${alarma.titulo}. Nivel ${NIVELES[nivel].label.toLowerCase()}.`}</div>
    </div>
  )
}
