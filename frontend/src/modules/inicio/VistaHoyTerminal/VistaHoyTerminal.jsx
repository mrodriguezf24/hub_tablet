import { useEffect, useState } from 'react'
import SegmentDisplay from '../../../components/SegmentDisplay/SegmentDisplay.jsx'
import { NIVELES, nivelDe } from '../../../components/AlarmScreen/urgencia.js'
import { useGuardado } from '../../../core/useGuardado.js'
import { useMovimientoReducido } from '../../../core/useMovimientoReducido.js'
import { diaCorto, fechaLarga } from '../../../core/fechas.js'
import { isoLocal, tareasDelDia } from '../../tablero_vida/tareas.js'
import './VistaHoyTerminal.css'

const dos = (n) => String(n).padStart(2, '0')
const MODOS = [{ id: 'reloj', label: 'RELOJ' }, { id: 'cuenta', label: 'CUENTA ATRÁS' }]

/** "12:30" si es hoy; "MAR 12:30" si es otro día */
const cuando = (e, ahora) =>
  (e.inicio.slice(0, 10) === isoLocal(ahora) ? '' : diaCorto(new Date(e.inicio.slice(0, 10) + 'T12:00:00').getDay()) + ' ') + e.inicio.slice(11, 16)

/** Milisegundos actuales al ritmo de la pantalla, solo mientras `activo`. */
function useAhoraMs(activo) {
  const [ms, setMs] = useState(() => Date.now())
  useEffect(() => {
    if (!activo) return
    let raf
    const tick = () => { setMs(Date.now()); raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [activo])
  return ms
}

/**
 * Cifras 00:00 grandes + :00 pequeñas.
 * Reloj: HH:MM y segundos. Cuenta atrás: HH:MM y segundos si falta más de una hora;
 * si falta menos, MM:SS y centésimas (con movimiento reducido, siempre segundos).
 */
function Cifras({ modo, ahora, proximo, reducido }) {
  const falta = proximo ? Math.max(0, new Date(proximo.inicio) - ahora) : 0
  // La cuenta atrás cabe en HH:MM:SS solo si el evento está a menos de 24 h
  const objetivo = proximo && falta < 86400000 ? proximo : null
  const conCentesimas = modo === 'cuenta' && objetivo && !reducido && falta < 3600000
  const ms = useAhoraMs(conCentesimas)

  let grande, pequeno
  if (modo === 'reloj') {
    grande = `${dos(ahora.getHours())}:${dos(ahora.getMinutes())}`
    pequeno = `:${dos(ahora.getSeconds())}`
  } else if (!objetivo) {
    grande = '--:--'
    pequeno = ':--'
  } else if (conCentesimas) {
    const resto = Math.max(0, new Date(objetivo.inicio).getTime() - ms)
    grande = `${dos(Math.floor(resto / 60000))}:${dos(Math.floor(resto / 1000) % 60)}`
    pequeno = `:${dos(Math.floor((resto % 1000) / 10))}`
  } else {
    grande = `${dos(Math.floor(falta / 3600000))}:${dos(Math.floor(falta / 60000) % 60)}`
    pequeno = `:${dos(Math.floor(falta / 1000) % 60)}`
  }

  return (
    <div className="tn__cifras">
      <SegmentDisplay value={grande} size="min(15rem, 36vh)" gap={0.07} label={grande} />
      <div aria-hidden="true">
        <SegmentDisplay value={pequeno} size="min(8rem, 19.2vh)" gap={0.09} />
      </div>
    </div>
  )
}

/** Un módulo lateral que se enciende al tocarlo y entonces muestra sus datos. */
function Modulo({ activo, onElegir, kanji, nombre, children }) {
  return (
    <button type="button" className={'tn__mod' + (activo ? ' is-on' : '')} aria-pressed={activo} onClick={onElegir}>
      <span className="tn__mod-cuerpo">
        <span className="tn__mod-cab">
          <span className="tn__mod-kanji" aria-hidden="true">{kanji}</span>
          <span className="tn__mod-nombre">{nombre}</span>
        </span>
        {activo && <span className="tn__mod-datos">{children}</span>}
      </span>
      <span className="tn__franjas" aria-hidden="true" />
    </button>
  )
}

/**
 * Composición "terminal" de la vista Hoy (temas ámbar CRT y e-ink):
 * pantalla grande con reloj o cuenta atrás al próximo evento, cuatro niveles de urgencia
 * y, a la derecha, tres módulos (agenda, estado del hub y clima).
 */
export default function VistaHoyTerminal({ ahora, eventos, tareas, clima, estado, umbrales, onToggleFullscreen }) {
  const reducido = useMovimientoReducido()
  const [modo, setModo] = useGuardado('hub.terminal.modo', 'reloj', ['reloj', 'cuenta'])
  const [fuente, setFuente] = useGuardado('hub.terminal.fuente', 'interno', ['interno', 'externo'])

  const futuros = eventos.filter((e) => !e.todo_el_dia && new Date(e.inicio) > ahora)
  const proximo = futuros[0]
  const nivel = nivelDe(proximo ? (new Date(proximo.inicio) - ahora) / 1000 : Infinity, umbrales)
  const hoy = tareasDelDia(tareas, ahora, true).length
  const cuenta = modo === 'cuenta'
  const hhmm = `${dos(ahora.getHours())}:${dos(ahora.getMinutes())}`

  return (
    <main className="tn">
      <section className="tn__pantalla" aria-label={cuenta ? 'Cuenta atrás al próximo evento' : 'Reloj'}>
        <header className="tn__cab">
          <div>
            <h1 className="tn__titulo">
              <span className="tn__kanji">{cuenta ? '次の予定まで' : '現在時刻'}</span>
              <span className="tn__latin">{cuenta ? 'Falta para el próximo evento' : 'Hora local'}</span>
            </h1>
            <div className="tn__sub">{cuenta ? 'あと' : fechaLarga(ahora)}</div>
          </div>

          <div className="tn__modos" role="radiogroup" aria-label="Qué muestra la pantalla">
            {MODOS.map((m) => (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={modo === m.id}
                className={'tn__modo' + (modo === m.id ? ' is-on' : '')}
                onClick={() => setModo(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>
        </header>

        <div
          className="tn__display"
          role="button"
          tabIndex={0}
          aria-label={`${cuenta ? 'Cuenta atrás' : 'Reloj'}. Toca para alternar pantalla completa`}
          onClick={onToggleFullscreen}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggleFullscreen() } }}
        >
          <Cifras modo={modo} ahora={ahora} proximo={proximo} reducido={reducido} />
        </div>

        <p className="tn__proximo">
          {proximo
            ? <>Próximo <span className="tn__hora">{cuando(proximo, ahora)}</span> {proximo.titulo}</>
            : 'Sin eventos próximos'}
          <span className="tn__sr"> Hora actual {hhmm}.</span>
        </p>

        <ol className="tn__niveles" aria-label="Nivel de urgencia">
          {NIVELES.map((n, i) => (
            <li key={n.id} className={'tn__nivel' + (i === nivel ? ' is-on' : '') + (i === nivel && i === 3 ? ' is-critico' : '')} aria-current={i === nivel ? 'true' : undefined}>
              <span className="tn__nivel-txt">{n.label}</span>
              <span className="tn__nivel-jp" aria-hidden="true">{n.jp}</span>
            </li>
          ))}
        </ol>
      </section>

      <aside className="tn__der" aria-label="Módulos">
        <Modulo activo={fuente === 'interno'} onElegir={() => setFuente('interno')} kanji="予定" nombre="Agenda">
          {futuros.slice(0, 2).map((e, i) => (
            <span key={i} className="tn__fila"><span className="tn__hora">{cuando(e, ahora)}</span> {e.titulo}</span>
          ))}
          {futuros.length === 0 && <span className="tn__fila">Sin eventos próximos</span>}
          <span className="tn__fila tn__fila--aparte">{hoy} {hoy === 1 ? 'pendiente' : 'pendientes'} hoy</span>
        </Modulo>

        <div className="tn__sis">
          <span className="tn__sis-jp" aria-hidden="true">中枢システム</span>
          <span className="tn__sis-txt" role="status">{estado?.texto ?? 'CONECTANDO…'}</span>
        </div>

        <Modulo activo={fuente === 'externo'} onElegir={() => setFuente('externo')} kanji="天気" nombre="Clima">
          {clima?.actual ? (
            <>
              <span className="tn__temp">
                <SegmentDisplay value={String(Math.round(clima.actual.temperatura))} size="3rem" gap={0.1} label={`${Math.round(clima.actual.temperatura)} grados`} />
                <span className="tn__fila">°C</span>
              </span>
              <span className="tn__fila">{clima.actual.descripcion}</span>
              {clima.dias?.[0] && <span className="tn__fila tn__fila--aparte">Máx {Math.round(clima.dias[0].max)}° · mín {Math.round(clima.dias[0].min)}°</span>}
            </>
          ) : <span className="tn__fila">Sin datos del clima</span>}
        </Modulo>
      </aside>
    </main>
  )
}
