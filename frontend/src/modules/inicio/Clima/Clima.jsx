import Panel from '../../../components/Panel/Panel.jsx'
import SegmentDisplay from '../../../components/SegmentDisplay/SegmentDisplay.jsx'
import './Clima.css'

/** Tarjeta del clima: temperatura en siete segmentos y los próximos tres días. */
export default function Clima({ clima, error }) {
  const actual = clima?.actual
  return (
    <Panel className="clima">
      <div className="clima__cab">
        CLIMA{clima?.ciudad && ` · ${clima.ciudad.toUpperCase()}`} <span className="clima__jp">天気</span>
      </div>

      {!actual && <p className={'clima__aviso' + (error ? ' is-error' : '')}>{error || 'Cargando…'}</p>}

      {actual && (
        <>
          <div className="clima__temp">
            <SegmentDisplay value={String(Math.round(actual.temperatura))} size="7.5rem" gap={0.092} label={`${Math.round(actual.temperatura)} grados`} />
            <span className="clima__texto" aria-hidden="true">{Math.round(actual.temperatura)}</span>
            <span className="clima__unidad" aria-hidden="true">°C</span>
          </div>
          <div className="clima__desc">{actual.descripcion}</div>

          <div className="clima__dias">
            {clima.dias.slice(0, 3).map((d, i) => (
              <div key={i} className="clima__dia">
                <div className="clima__dia-cab">
                  <span>{String(d.dia).toUpperCase()}</span>
                  {d.lluvia >= 30 && <span className="clima__lluvia" aria-label={`probabilidad de lluvia ${d.lluvia} %`}>{d.lluvia} %</span>}
                </div>
                <div className="clima__valores">{Math.round(d.max)}° <span className="clima__min">{Math.round(d.min)}°</span></div>
              </div>
            ))}
          </div>
        </>
      )}
    </Panel>
  )
}
