import { PiePagina, SECCIONES } from '../../../components/PaginaPeriodico/PaginaPeriodico.jsx'
import { nivelDe } from '../../../components/AlarmScreen/urgencia.js'
import { fechaLarga } from '../../../core/fechas.js'
import { estadoEvento } from '../../tablero_vida/Agenda/Agenda.jsx'
import { diasHastaVencer } from '../../tablero_vida/Pendientes/Pendientes.jsx'
import RelojModos from '../relojes/RelojModos.jsx'
import './VistaHoyPeriodico.css'

const dos = (n) => String(n).padStart(2, '0')
const TIPOS = ['Normal', 'Última hora', 'Urgente', 'Extra']
const ORDEN_PRIO = { alta: 0, media: 1, baja: 2 }

/** "4 h 32 min", "28 min", "45 s" */
function duracion(ms) {
  const min = Math.floor(ms / 60000)
  if (min >= 60) return `${Math.floor(min / 60)} h ${dos(min % 60)} min`
  if (min >= 1) return `${min} min`
  return `${Math.max(1, Math.floor(ms / 1000))} s`
}

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`

/** El texto de la banda de aviso: solo existe cuando el nivel no es el normal. */
function banda(nivel, titulo, resto) {
  if (nivel === 1) return `Última hora: faltan ${duracion(resto)} para ${titulo}.`
  if (nivel === 2) return `Urgente: ${titulo} empieza en ${duracion(resto)}.`
  return `¡Edición extra! ${titulo} empieza ahora.`
}

/**
 * Portada del layout "periodico": cabecera con el tiempo y el nombre del periódico,
 * titular con la hora (que sigue siendo el carrusel de relojes), agenda y pendientes, e índice de páginas.
 * El nivel de urgencia sale del próximo evento y se lee como tipo de titular.
 */
export default function VistaHoyPeriodico({
  ahora, relojes, eventosHoy, eventosError, tareas, tareasError, clima, estado, umbrales,
  vistas, vista, onIr, onCompletar, onEvento,
}) {
  const hhmm = `${dos(ahora.getHours())}:${dos(ahora.getMinutes())}`
  const proximo = eventosHoy.find((e) => !e.todo_el_dia && new Date(e.inicio) > ahora)
  const resto = proximo ? new Date(proximo.inicio) - ahora : Infinity
  const nivel = nivelDe(resto / 1000, umbrales)

  const pendientes = tareas
    .filter((t) => t.estado !== 'hecha')
    .map((t) => ({ t, dias: diasHastaVencer(t, ahora) }))
    .filter((x) => x.dias <= 0)
    .sort((a, b) => a.dias - b.dias || (ORDEN_PRIO[a.t.prioridad] ?? 1) - (ORDEN_PRIO[b.t.prioridad] ?? 1))

  const actual = clima?.actual
  const bajada = proximo
    ? `Quedan ${duracion(resto)} para ${proximo.titulo}, a las ${proximo.inicio.slice(11, 16)}.`
    : 'No quedan citas para hoy.'

  const cara = (
    <div className="pd__cara">
      <span className="pd__son">{ahora.getHours() === 1 ? 'Es la' : 'Son las'}</span>
      <h1 className="pd__hora" aria-label={`${hhmm}, ${fechaLarga(ahora)}`}>
        {hhmm}<small aria-hidden="true">{dos(ahora.getSeconds())}</small>
      </h1>
      <p className="pd__bajada">{bajada}</p>
      <p className="pd__texto">
        El día trae {plural(eventosHoy.length, 'cita', 'citas')} y {plural(pendientes.length, 'pendiente', 'pendientes')}.
        {actual && ` En ${clima.ciudad} hay ${Math.round(actual.temperatura)} grados y el cielo está ${actual.descripcion.toLowerCase()}.`}
      </p>
    </div>
  )

  return (
    <main className="pd">
      <header className="pd__cab">
        <section className="pd__caja" aria-label="El tiempo">
          {actual ? (
            <>
              <span className="pd__temp">{Math.round(actual.temperatura)}°</span>
              <span className="pd__caja-t">{actual.descripcion}</span>
              <span className="pd__caja-s">{clima.dias.slice(1, 4).map((d) => `${d.dia} ${Math.round(d.max)}°`).join(' · ')}</span>
            </>
          ) : <span className="pd__caja-t">Sin datos del tiempo</span>}
        </section>

        <div className="pd__nombre">
          <span className="pd__logo">El Diario</span>
          <span className="pd__fecha">{fechaLarga(ahora)}</span>
        </div>

        <section className="pd__caja" aria-label="Estado del hub">
          <span className="pd__caja-t pd__caja-t--fuerte">Próxima cita</span>
          <span>{proximo ? proximo.titulo : 'Ninguna hoy'}</span>
          <span className="pd__caja-s" role="status">{estado?.texto?.toLowerCase().replace(/^./, (c) => c.toUpperCase()) ?? 'Conectando…'}</span>
        </section>
      </header>

      <div className="pd__filete" aria-hidden="true" />

      {nivel > 0 && (
        <div className={'pd__banda pd__banda--' + nivel} role="status">{banda(nivel, proximo.titulo, resto)}</div>
      )}

      <div className="pd__cols">
        <section className="pd__titular" aria-label="Titular del día">
          <RelojModos escala="amplia" relojes={relojes} ahora={ahora} reloj={cara} />
        </section>

        <div className="pd__regla" aria-hidden="true" />

        <section className="pd__col" aria-label="Agenda y pendientes">
          <h2 className="pd__h2">Agenda de hoy</h2>
          {eventosError && <p className="pd__vacio pd__vacio--error">{eventosError}</p>}
          {!eventosError && eventosHoy.length === 0 && <p className="pd__vacio">Sin citas hoy.</p>}
          <ul className="pd__lista">
            {eventosHoy.map((e, i) => {
              const { hora, estado: st, state } = estadoEvento(e, ahora)
              return (
                <li key={e.inicio + e.titulo + i}>
                  <button type="button" className={'pd__cita' + (state ? ` is-${state}` : '')} onClick={() => e.id && onEvento(e)} disabled={!e.id}>
                    <span className="pd__cita-hora">{hora}</span>
                    <span className="pd__cita-datos">
                      <span className="pd__cita-titulo">{e.titulo}</span>
                      <span className="pd__cita-estado">{st.toLowerCase()}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>

          <h2 className="pd__h2">Pendientes</h2>
          {tareasError && <p className="pd__vacio pd__vacio--error">{tareasError}</p>}
          {!tareasError && pendientes.length === 0 && <p className="pd__vacio">Todo al día.</p>}
          <ul className="pd__lista">
            {pendientes.slice(0, 6).map(({ t, dias }, i) => (
              <li key={t.id ?? t.tarea + i}>
                <button type="button" className="pd__tarea" onClick={() => t.id && onCompletar(t)} disabled={!t.id}>
                  <span className="pd__casilla" aria-hidden="true" />
                  <span className="pd__tarea-t">{t.tarea}</span>
                  {dias < 0 && <span className="pd__tarea-tarde">atrasada</span>}
                </button>
              </li>
            ))}
          </ul>
        </section>

        <div className="pd__regla" aria-hidden="true" />

        <nav className="pd__col" aria-label="En este número">
          <h2 className="pd__h2">En este número</h2>
          {vistas.map((v, i) => (
            <button key={v.id} type="button" className={'pd__idx' + (v.id === vista ? ' is-aqui' : '')} aria-current={v.id === vista ? 'page' : undefined} onClick={() => onIr(v.id)}>
              <span>{SECCIONES[v.id]?.nombre ?? v.label}</span>
              <span className="pd__puntos" aria-hidden="true" />
              <span>{i + 1}</span>
            </button>
          ))}
          <h2 className="pd__h2 pd__h2--aparte">Tipo de titular</h2>
          <ol className="pd__tipos" aria-label="Nivel de urgencia">
            {TIPOS.map((t, i) => (
              <li key={t} className={'pd__tipo' + (i === nivel ? ' is-on' : '')} aria-current={i === nivel ? 'true' : undefined}>{t}</li>
            ))}
          </ol>
        </nav>
      </div>

      <PiePagina vistas={vistas} vista={vista} onIr={onIr} />
    </main>
  )
}
