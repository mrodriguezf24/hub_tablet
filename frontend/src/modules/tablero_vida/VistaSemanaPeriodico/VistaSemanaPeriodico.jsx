import { DIAS, MESES } from '../../../core/fechas.js'
import { estadoEvento } from '../Agenda/Agenda.jsx'
import { isoLocal, tareasDelDia } from '../tareas.js'
import './VistaSemanaPeriodico.css'

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
const dos = (n) => String(n).padStart(2, '0')
const minutos = (iso) => Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16))

/** Reparte los eventos de un día en carriles para que los que se solapan vayan lado a lado. */
function carriles(eventos) {
  const orden = [...eventos].sort((a, b) => a.ini - b.ini)
  const fin = []
  const res = orden.map((e) => {
    let c = fin.findIndex((f) => f <= e.ini)
    if (c < 0) c = fin.length
    fin[c] = e.fin
    return { ...e, carril: c }
  })
  return res.map((e) => {
    const vecinos = res.filter((o) => o.ini < e.fin && e.ini < o.fin)
    return { ...e, total: Math.max(...vecinos.map((o) => o.carril)) + 1 }
  })
}

/**
 * Parrilla semanal del layout "periodico": una columna por día, horas en vertical,
 * un bloque por cita y una línea roja para ahora. A la derecha, lo destacado y cómo leerla.
 */
export default function VistaSemanaPeriodico({ ahora, eventos, tareas, error, onCompletar, onEvento }) {
  const dias = Array.from({ length: 7 }, (_, i) => {
    const f = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + i)
    const iso = isoLocal(f)
    const delDia = eventos.filter((e) => e.inicio.startsWith(iso))
    return {
      iso, fecha: f, esHoy: i === 0,
      todoDia: delDia.filter((e) => e.todo_el_dia),
      citas: delDia.filter((e) => !e.todo_el_dia).map((e) => {
        const ini = minutos(e.inicio)
        const fin = e.fin.startsWith(iso) ? Math.max(minutos(e.fin), ini + 30) : 24 * 60
        return { e, ini, fin }
      }),
      tareas: tareasDelDia(tareas, f, i === 0),
    }
  })

  // El rango de horas se ajusta a lo que hay, con un mínimo de 8:00 a 21:00
  const todas = dias.flatMap((d) => d.citas)
  const desde = Math.min(8, ...todas.map((c) => Math.floor(c.ini / 60)))
  const hasta = Math.max(21, ...todas.map((c) => Math.ceil(c.fin / 60)))
  const horas = hasta - desde
  const pct = (min) => ((min - desde * 60) / (horas * 60)) * 100
  const ahoraMin = ahora.getHours() * 60 + ahora.getMinutes()

  const [d0, d6] = [dias[0].fecha, dias[6].fecha]
  const rango = `Del ${DIAS[d0.getDay()]} ${d0.getDate()} de ${MESES[d0.getMonth()]} al ${DIAS[d6.getDay()]} ${d6.getDate()} de ${MESES[d6.getMonth()]}`

  const siguienteHoy = dias[0].citas.map((c) => c.e).find((e) => new Date(e.inicio) > ahora)
  const faltan = siguienteHoy && Math.ceil((new Date(siguienteHoy.inicio) - ahora) / 60000)
  const faltaTxt = faltan && (faltan >= 60 ? `${Math.floor(faltan / 60)} h ${dos(faltan % 60)} min` : `${faltan} min`)
  const proxima = dias.slice(1).flatMap((d) => [...d.todoDia, ...d.citas.map((c) => c.e)]).find(Boolean)
  const totalSemana = dias.reduce((n, d) => n + d.todoDia.length + d.citas.length, 0)
  const hayTareas = dias.some((d) => d.tareas.length > 0)

  return (
    <main className="ps">
      <section className="ps__parrilla" aria-label="Parrilla semanal">
        <h2 className="ps__sr">{rango}</h2>
        {error && <p className="ps__error" role="alert">{error}</p>}

        <div className="ps__fila ps__dias">
          <span />
          {dias.map((d) => (
            <div key={d.iso} className={'ps__dia' + (d.esHoy ? ' is-hoy' : '')}>
              <span>{d.esHoy ? `Hoy, ${DIAS[d.fecha.getDay()].slice(0, 3)}` : cap(DIAS[d.fecha.getDay()].slice(0, 3))}</span>
              <b>{d.fecha.getDate()}{d.fecha.getDate() === 1 ? ` ${MESES[d.fecha.getMonth()].slice(0, 3)}` : ''}</b>
            </div>
          ))}
        </div>

        {/* Citas de todo el día y tareas: sin hora, van en una franja propia */}
        <div className="ps__fila ps__franja">
          <span className="ps__franja-t">Sin hora</span>
          {dias.map((d) => (
            <ul key={d.iso} className="ps__sinhora">
              {d.todoDia.map((e, i) => (
                <li key={e.inicio + e.titulo + i}>
                  <button type="button" className="ps__chip ps__chip--cita" onClick={() => e.id && onEvento(e)} disabled={!e.id}>{e.titulo}</button>
                </li>
              ))}
              {d.tareas.map((t, i) => (
                <li key={t.id ?? t.tarea + i}>
                  <button type="button" className={'ps__chip ps__chip--tarea' + (t.prioridad === 'alta' ? ' is-alta' : '')} onClick={() => t.id && onCompletar(t)} disabled={!t.id}>
                    {t.tarea}{t.prioridad === 'alta' && <span className="ps__sr"> (prioridad alta)</span>}
                  </button>
                </li>
              ))}
            </ul>
          ))}
        </div>

        <div className="ps__fila ps__cuerpo" style={{ '--horas': horas }}>
          <div className="ps__horas" aria-hidden="true">
            {Array.from({ length: horas }, (_, k) => <span key={k} style={{ top: `${(k / horas) * 100}%` }}>{dos(desde + k)}:00</span>)}
          </div>
          {dias.map((d) => (
            <div key={d.iso} className={'ps__col' + (d.esHoy ? ' is-hoy' : '')}>
              {d.esHoy && ahoraMin >= desde * 60 && ahoraMin <= hasta * 60 && (
                <div className="ps__ahora" aria-hidden="true" style={{ top: `${pct(ahoraMin)}%` }} />
              )}
              {carriles(d.citas).map(({ e, ini, fin, carril, total }) => {
                const st = d.esHoy ? estadoEvento(e, ahora).state : undefined
                return (
                  <button
                    key={e.inicio + e.titulo}
                    type="button"
                    className={'ps__cita' + (st ? ` is-${st}` : '')}
                    style={{ top: `${pct(ini)}%`, height: `${pct(fin) - pct(ini)}%`, left: `calc(${(carril / total) * 100}% + 2px)`, width: `calc(${100 / total}% - 4px)` }}
                    onClick={() => e.id && onEvento(e)}
                    disabled={!e.id}
                  >
                    <b>{e.inicio.slice(11, 16)}</b>
                    <span>{e.titulo}</span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </section>

      {/* Teléfono: la parrilla de siete columnas no cabe, así que se lee como una lista por días (ver periodico-movil.css) */}
      <section className="ps__lista" aria-label="Agenda por días">
        {dias.map((d) => {
          const hay = d.todoDia.length + d.citas.length + d.tareas.length > 0
          return (
            <div key={d.iso} className={'ps__d' + (d.esHoy ? ' is-hoy' : '')}>
              <h3 className="ps__d-cab">{d.esHoy ? 'Hoy' : cap(DIAS[d.fecha.getDay()])} <b>{d.fecha.getDate()} {MESES[d.fecha.getMonth()].slice(0, 3)}</b></h3>
              {!hay && <p className="ps__d-vacio">Sin citas</p>}
              <ul className="ps__d-items">
                {d.todoDia.map((e, i) => (
                  <li key={e.inicio + e.titulo + i}>
                    <button type="button" className="ps__it" onClick={() => e.id && onEvento(e)} disabled={!e.id}>
                      <span className="ps__it-h">Todo el día</span><span className="ps__it-t">{e.titulo}</span>
                    </button>
                  </li>
                ))}
                {[...d.citas].sort((a, b) => a.ini - b.ini).map(({ e }) => {
                  const st = d.esHoy ? estadoEvento(e, ahora).state : undefined
                  return (
                    <li key={e.inicio + e.titulo}>
                      <button type="button" className={'ps__it' + (st ? ` is-${st}` : '')} onClick={() => e.id && onEvento(e)} disabled={!e.id}>
                        <span className="ps__it-h">{e.inicio.slice(11, 16)}</span><span className="ps__it-t">{e.titulo}</span>
                      </button>
                    </li>
                  )
                })}
                {d.tareas.map((t, i) => (
                  <li key={t.id ?? t.tarea + i}>
                    <button type="button" className={'ps__it ps__it--tarea' + (t.prioridad === 'alta' ? ' is-alta' : '')} onClick={() => t.id && onCompletar(t)} disabled={!t.id}>
                      <span className="ps__it-h">Tarea</span><span className="ps__it-t">{t.tarea}{t.prioridad === 'alta' && <span className="ps__sr"> (prioridad alta)</span>}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </section>

      <aside className="ps__lado" aria-label="Lo destacado">
        <div>
          <h2 className="ps__h2">Lo mejor de hoy</h2>
          <p className="ps__nota">
            {siguienteHoy
              ? `A las ${siguienteHoy.inicio.slice(11, 16)}, ${siguienteHoy.titulo}: faltan ${faltaTxt}.`
              : dias[0].citas.length ? 'Las citas de hoy ya han pasado.' : 'Hoy no hay citas con hora.'}
          </p>
        </div>
        <div>
          <h2 className="ps__h2">Esta semana</h2>
          <p className="ps__nota">
            {totalSemana === 0
              ? 'No hay citas en los próximos siete días.'
              : `${totalSemana} ${totalSemana === 1 ? 'cita' : 'citas'} en siete días.${proxima ? ` Después de hoy, la siguiente es «${proxima.titulo}».` : ''}`}
            {hayTareas && ' Las tareas van en la franja sin hora.'}
          </p>
        </div>
        <div>
          <h2 className="ps__h2">Cómo leer la parrilla</h2>
          <ul className="ps__leyenda">
            <li><span className="ps__muestra ps__muestra--cita" />Cita</li>
            <li><span className="ps__muestra ps__muestra--ahora" />Cita en curso</li>
            <li><span className="ps__muestra ps__muestra--tarea" />Tarea o cita sin hora</li>
            <li><span className="ps__muestra ps__muestra--linea" />Ahora, {dos(ahora.getHours())}:{dos(ahora.getMinutes())}</li>
          </ul>
        </div>
      </aside>
    </main>
  )
}
