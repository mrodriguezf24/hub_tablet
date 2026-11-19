import Panel from '../../../components/Panel/Panel.jsx'
import SegmentDisplay from '../../../components/SegmentDisplay/SegmentDisplay.jsx'
import { DIAS, fechaCorta } from '../../../core/fechas.js'
import { estadoEvento } from '../Agenda/Agenda.jsx'
import { isoLocal, tareasDelDia } from '../tareas.js'
import './VistaSemana.css'

/** Hoy + los 6 días siguientes, con eventos y tareas de cada día. */
export default function VistaSemana({ ahora, eventos, tareas, error, onCompletar, onEvento }) {
  const hoyISO = isoLocal(ahora)
  const dias = Array.from({ length: 7 }, (_, i) => {
    const f = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + i)
    const iso = isoLocal(f)
    return {
      iso,
      fecha: f,
      esHoy: i === 0,
      etiqueta: i === 0 ? 'HOY' : i === 1 ? 'MAÑANA' : DIAS[f.getDay()].toUpperCase(),
      eventos: eventos.filter((e) => e.inicio.startsWith(iso)),
      tareas: tareasDelDia(tareas, f, i === 0),
    }
  })

  return (
    <main className="sem">
      <header className="sem__cab">
        <h2 className="sem__titulo">SEMANA <span className="sem__jp">週間</span></h2>
        <span className="sem__rango">{fechaCorta(dias[0].fecha)} – {fechaCorta(dias[6].fecha)}</span>
      </header>
      {error && <p className="sem__error" role="alert">{error}</p>}

      <div className="sem__dias">
        {dias.map((d) => (
          <Panel
            key={d.iso}
            screws={false}
            className={'sem__dia' + (d.esHoy ? ' sem__dia--hoy' : '')}
            aria-label={`${d.etiqueta} ${d.fecha.getDate()}`}
          >
            <div className="sem__dia-cab">
              <span className="sem__etiqueta">{d.etiqueta}</span>
              <SegmentDisplay
                value={String(d.fecha.getDate())}
                size="2.25rem"
                gap={0.1}
                on={d.esHoy ? 'var(--accent)' : undefined}
                label={`día ${d.fecha.getDate()}`}
              />
            </div>

            <ul className="sem__lista">
              {d.eventos.length === 0 && d.tareas.length === 0 && <li className="sem__vacio">—</li>}
              {d.eventos.map((e, i) => {
                const estado = d.esHoy ? estadoEvento(e, ahora).state : undefined
                return (
                  <li key={e.inicio + e.titulo + i} className={'sem__ev' + (estado ? ` sem__ev--${estado}` : '')}>
                    {(() => {
                      const contenido = (
                        <>
                          <span className="sem__hora">{e.todo_el_dia ? 'DÍA' : e.inicio.slice(11, 16)}</span>
                          <span className="sem__texto">{e.titulo}</span>
                        </>
                      )
                      // Con id (Google Calendar o ejemplo) el evento se puede tocar para editarlo o eliminarlo
                      return onEvento && e.id ? (
                        <button type="button" className="sem__ev-btn" onClick={() => onEvento(e)} aria-label={`Evento: ${e.titulo}`}>
                          {contenido}
                        </button>
                      ) : contenido
                    })()}
                  </li>
                )
              })}
              {d.tareas.map((t, i) => (
                <li key={t.tarea + (t.fecha || '') + i} className="sem__tarea">
                  {(() => {
                    const contenido = (
                      <>
                        <span className={'sem__marca' + (t.prioridad === 'alta' ? ' is-alta' : '')} aria-hidden="true" />
                        <span className="sem__texto">{t.tarea}{t.prioridad === 'alta' && <span className="sem__sr"> (prioridad alta)</span>}</span>
                      </>
                    )
                    // Con id (Google Tasks o ejemplo) la tarea se puede tocar para marcarla como hecha
                    return onCompletar && t.id ? (
                      <button type="button" className="sem__tarea-btn" onClick={() => onCompletar(t)} aria-label={`Marcar como hecha: ${t.tarea}`}>
                        {contenido}
                      </button>
                    ) : contenido
                  })()}
                </li>
              ))}
            </ul>
          </Panel>
        ))}
      </div>
    </main>
  )
}
