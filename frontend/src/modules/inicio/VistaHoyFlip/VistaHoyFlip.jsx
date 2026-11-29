import FlipDigitos from '../../../components/FlipDigitos/FlipDigitos.jsx'
import { NIVELES, UMBRALES, nivelDe } from '../../../components/AlarmScreen/urgencia.js'
import { DIAS, MES_CORTO } from '../../../core/fechas.js'
import { estadoEvento } from '../../tablero_vida/Agenda/Agenda.jsx'
import { diasHastaVencer } from '../../tablero_vida/Pendientes/Pendientes.jsx'
import RelojModos from '../relojes/RelojModos.jsx'
import './VistaHoyFlip.css'

const dos = (n) => String(n).padStart(2, '0')
const ORDEN_PRIO = { alta: 0, media: 1, baja: 2 }
const NOMBRES = ['Reposo', 'Aviso', 'Urgente', 'Crítico']
const MENSAJES = ['Falta mucho, sigue con lo tuyo.', 'Ya toca ir preparándolo todo.', 'Queda poco.', 'Está a punto de empezar.']

/** Icono del tiempo según la descripción (SVG, sin emoji) */
function IconoTiempo({ descripcion = '' }) {
  const d = descripcion.toLowerCase()
  const p = { width: 44, height: 44, viewBox: '0 0 48 48', fill: 'none', stroke: 'currentColor', strokeWidth: 2.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }
  if (/despejad|soleado|sol\b/.test(d)) {
    return <svg {...p}><circle cx="24" cy="24" r="8" /><path d="M24 6v5M24 37v5M6 24h5M37 24h5M11.3 11.3l3.5 3.5M33.2 33.2l3.5 3.5M36.7 11.3l-3.5 3.5M14.8 33.2l-3.5 3.5" /></svg>
  }
  if (/lluv|llovizn|chubasc|tormenta/.test(d)) {
    return <svg {...p}><path d="M14 30h20a8 8 0 0 0 .8-15.96A11 11 0 0 0 13.4 16.6 6.7 6.7 0 0 0 14 30z" /><path d="M18 36l-2 5M26 36l-2 5M34 36l-2 5" /></svg>
  }
  return <svg {...p}><path d="M14 36h20a8 8 0 0 0 .8-15.96A11 11 0 0 0 13.4 22.6 6.7 6.7 0 0 0 14 36z" /></svg>
}

/** Una ficha de una sola pieza (fecha, hora de una cita): el mismo lenguaje que la tarjeta, sin giro */
const Ficha = ({ children, className = '' }) => <span className={'fl-ficha ' + className} aria-hidden="true"><span>{children}</span></span>

/**
 * Hoy con reloj flip: el reloj de tarjetas es el protagonista (sigue siendo el carrusel de relojes del hub);
 * debajo, la cuenta atrás al próximo evento con su nivel, la agenda y los pendientes.
 */
export default function VistaHoyFlip({ ahora, relojes, eventosHoy, eventosError, tareas, tareasError, clima, umbrales, onCompletar, onEvento }) {
  const hhmm = `${dos(ahora.getHours())}${dos(ahora.getMinutes())}`
  const proximo = eventosHoy.find((e) => !e.todo_el_dia && new Date(e.inicio) > ahora)
  const resto = proximo ? new Date(proximo.inicio) - ahora : null
  const nivel = resto === null ? 0 : nivelDe(resto / 1000, umbrales)
  const min = resto === null ? 0 : Math.ceil(resto / 60000)
  const cuenta = `${dos(Math.min(99, Math.floor(min / 60)))}${dos(min % 60)}`
  const u = { ...UMBRALES, ...umbrales }
  const cuando = [`más de ${u.aviso} min`, `${u.urgente} a ${u.aviso} min`, `${u.critico} a ${u.urgente} min`, `menos de ${u.critico} min`]

  const pendientes = tareas
    .filter((t) => t.estado !== 'hecha')
    .map((t) => ({ t, dias: diasHastaVencer(t, ahora) }))
    .filter((x) => x.dias <= 0)
    .sort((a, b) => a.dias - b.dias || (ORDEN_PRIO[a.t.prioridad] ?? 1) - (ORDEN_PRIO[b.t.prioridad] ?? 1))

  const actual = clima?.actual
  const siguiente = proximo && eventosHoy.find((e) => e === proximo)

  const cara = (
    <div className="fl__cara" role="img" aria-label={`Son las ${hhmm.slice(0, 2)}:${hhmm.slice(2)}`}>
      <FlipDigitos value={hhmm.slice(0, 2)} size="var(--fl-reloj)" gap="0.035em" label="" />
      <span className="fl__puntos" aria-hidden="true"><i /><i /></span>
      <FlipDigitos value={hhmm.slice(2)} size="var(--fl-reloj)" gap="0.035em" label="" />
    </div>
  )

  return (
    <main className="fl">
      <section className="fl__reloj" aria-label="Reloj">
        <div className="fl__reloj-cara">
          <RelojModos escala="amplia" relojes={relojes} ahora={ahora} reloj={cara} />
        </div>
        <div className="fl__lado">
          <div className="fl__fecha" role="img" aria-label={`${DIAS[ahora.getDay()]} ${ahora.getDate()} de ${MES_CORTO[ahora.getMonth()].toLowerCase()}`}>
            <Ficha className="fl-ficha--l">{DIAS[ahora.getDay()].slice(0, 3).toUpperCase()}</Ficha>
            <Ficha className="fl-ficha--s">{ahora.getDate()}</Ficha>
            <Ficha className="fl-ficha--l">{MES_CORTO[ahora.getMonth()]}</Ficha>
          </div>
          <div className="fl__clima">
            {actual ? (
              <>
                <IconoTiempo descripcion={actual.descripcion} />
                <div>
                  <div className="fl__temp">{Math.round(actual.temperatura)} °C</div>
                  <div className="fl__desc">{actual.descripcion}{clima.ciudad ? ` en ${clima.ciudad}` : ''}</div>
                </div>
              </>
            ) : <div className="fl__desc">Sin datos del tiempo</div>}
          </div>
          <div>
            <div className="fl__seg" aria-hidden="true"><i style={{ width: `${(ahora.getSeconds() / 60) * 100}%` }} /></div>
            <div className="fl__seg-t">Segundos de este minuto</div>
          </div>
        </div>
      </section>

      <div className="fl__cols">
        <section
          className="fl__card fl__proximo"
          aria-label="Próximo evento"
          style={{ '--flip-card': `var(--nivel-${nivel}-cara)`, '--flip-card2': `var(--nivel-${nivel}-cara2)`, '--flip-num': `var(--nivel-${nivel}-num)` }}
        >
          <h2 className="fl__h2">{siguiente ? siguiente.titulo : 'Sin eventos próximos'}</h2>
          <p className="fl__sub">
            {siguiente ? <>Hoy a las {siguiente.inicio.slice(11, 16)}. {MENSAJES[nivel]}</> : 'No quedan citas para hoy.'}
          </p>
          {siguiente && (
            <div className="fl__cuenta" role="img" aria-label={`Faltan ${Math.floor(min / 60)} horas y ${min % 60} minutos`}>
              <FlipDigitos value={cuenta.slice(0, 2)} size="var(--fl-cuenta)" gap="0.05em" label="" />
              <span className="fl__ud" aria-hidden="true">h</span>
              <FlipDigitos value={cuenta.slice(2)} size="var(--fl-cuenta)" gap="0.05em" label="" className="fl__min" />
              <span className="fl__ud" aria-hidden="true">min</span>
            </div>
          )}
          <ol className="fl__niveles" aria-label="Nivel de la cuenta atrás">
            {NIVELES.map((n, i) => (
              <li
                key={n.id}
                className={'fl__nivel' + (i === nivel && siguiente ? ' is-on' : '')}
                aria-current={i === nivel && siguiente ? 'true' : undefined}
                style={{ '--n-cara': `var(--nivel-${i}-cara)`, '--n-num': `var(--nivel-${i}-num)` }}
              >
                <span className="fl__punto" aria-hidden="true" />
                {NOMBRES[i]}
                <small>{cuando[i]}</small>
              </li>
            ))}
          </ol>
          <p className="fl__nota">El nivel cambia solo según el tiempo que falta.</p>
        </section>

        <section className="fl__card" aria-label="Agenda de hoy">
          <h2 className="fl__h2">Agenda de hoy</h2>
          {eventosError && <p className="fl__vacio fl__vacio--error" role="alert">{eventosError}</p>}
          {!eventosError && eventosHoy.length === 0 && <p className="fl__vacio">Sin eventos hoy.</p>}
          <ul className="fl__lista">
            {eventosHoy.map((e, i) => {
              const { hora, estado, state } = estadoEvento(e, ahora)
              const esSig = e === proximo
              return (
                <li key={e.inicio + e.titulo + i}>
                  <button type="button" className={'fl__fila' + (state ? ` is-${state}` : '')} onClick={() => e.id && onEvento(e)} disabled={!e.id}>
                    <Ficha className={'fl-ficha--h' + (esSig ? ' is-sig' : '')}>{hora}</Ficha>
                    <span className="fl__fila-t">
                      <span className="fl__fila-titulo" style={{ fontWeight: esSig ? 700 : 500 }}>{e.titulo}</span>
                      <span className="fl__fila-sub">{state === 'dim' ? 'Ya pasó' : state === 'hot' ? 'En curso' : (e.calendario || estado.toLowerCase())}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="fl__card" aria-label="Pendientes">
          <h2 className="fl__h2">Pendientes</h2>
          <p className="fl__sub">{pendientes.length === 1 ? '1 pendiente para hoy' : `${pendientes.length} pendientes para hoy`}</p>
          {tareasError && <p className="fl__vacio fl__vacio--error" role="alert">{tareasError}</p>}
          {!tareasError && pendientes.length === 0 && <p className="fl__vacio">Todo al día.</p>}
          <ul className="fl__lista">
            {pendientes.slice(0, 6).map(({ t, dias }, i) => (
              <li key={t.id ?? t.tarea + i}>
                <button type="button" className="fl__tarea" onClick={() => t.id && onCompletar(t)} disabled={!t.id}>
                  <span className="fl__caja" aria-hidden="true" />
                  <span className="fl__tarea-t">{t.tarea}</span>
                  {dias < 0 && <span className="fl__tarde">Atrasada</span>}
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}
