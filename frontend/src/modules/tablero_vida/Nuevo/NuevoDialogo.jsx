import { useState } from 'react'
import Sheet from '../../../components/Sheet/Sheet.jsx'
import { enviar } from '../../../core/useApi.js'
import { isoLocal } from '../tareas.js'

const dos = (n) => String(n).padStart(2, '0')
const DURACIONES = [{ id: 30, label: '30 min' }, { id: 60, label: '1 h' }, { id: 120, label: '2 h' }]

const sumarMinutos = (hhmm, min) => {
  const [h, m] = hhmm.split(':').map(Number)
  const total = Math.min(h * 60 + m + min, 23 * 60 + 59)
  return `${dos(Math.floor(total / 60))}:${dos(total % 60)}`
}

/** Próxima media hora (p. ej. 20:12 → 20:30) como hora de inicio sugerida. */
const horaSugerida = () => {
  const d = new Date()
  let total = Math.ceil((d.getHours() * 60 + d.getMinutes() + 1) / 30) * 30
  if (total >= 1440) total = 1410 // pasada la medianoche: 23:30
  return `${dos(Math.floor(total / 60))}:${dos(total % 60)}`
}

const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000)

/** 'sin' | 'hoy' | 'manana' | 'otro' a partir de una fecha AAAA-MM-DD */
const cuandoDe = (fecha) => {
  if (!fecha) return 'sin'
  const d = diasEntre(isoLocal(new Date()), fecha)
  return d === 0 ? 'hoy' : d === 1 ? 'manana' : 'otro'
}

function Chips({ etiqueta, valor, opciones, onCambiar }) {
  return (
    <div className="sheet__grupo">
      <span className="sheet__etiqueta">{etiqueta}</span>
      <div className="sheet__chips" role="radiogroup" aria-label={etiqueta}>
        {opciones.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={valor === o.id} className="sheet__chip" onClick={() => onCambiar(o.id)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * Crear o editar una tarea (Google Tasks) o un evento (Google Calendar) desde la tablet.
 * Campos grandes, fechas y duraciones con un toque, y el teclado en pantalla solo para el título.
 *
 * inicial: sin valor = crear; { tipo: 'tarea', tarea } o { tipo: 'evento', evento } = editar.
 */
export default function NuevoDialogo({ inicial, onCerrar, onGuardado }) {
  const editando = Boolean(inicial)
  const ta = inicial?.tipo === 'tarea' ? inicial.tarea : null
  const ev = inicial?.tipo === 'evento' ? inicial.evento : null

  // Un evento de varios días no se puede mover desde aquí sin estropearlo: solo se cambia el título
  const soloTitulo = Boolean(
    ev && (ev.todo_el_dia ? diasEntre(ev.inicio.slice(0, 10), ev.fin.slice(0, 10)) > 1 : ev.inicio.slice(0, 10) !== ev.fin.slice(0, 10)),
  )
  const minutosEv = ev && !ev.todo_el_dia ? Math.round((new Date(ev.fin) - new Date(ev.inicio)) / 60000) : 60

  const [tipo, setTipo] = useState(inicial?.tipo ?? 'tarea')
  const [titulo, setTitulo] = useState(ta?.tarea ?? ev?.titulo ?? '')
  const [cuando, setCuando] = useState(ta ? cuandoDe(ta.fecha) : ev ? cuandoDe(ev.inicio.slice(0, 10)) : 'hoy') // 'sin' | 'hoy' | 'manana' | 'otro'
  const [otraFecha, setOtraFecha] = useState(ta?.fecha ?? ev?.inicio.slice(0, 10) ?? isoLocal(new Date()))
  const [todoElDia, setTodoElDia] = useState(Boolean(ev?.todo_el_dia))
  const [inicio, setInicio] = useState(ev && !ev.todo_el_dia ? ev.inicio.slice(11, 16) : horaSugerida)
  const [duracion, setDuracion] = useState(DURACIONES.some((d) => d.id === minutosEv) ? minutosEv : ev ? 'otra' : 60)
  const [fin, setFin] = useState(ev && !ev.todo_el_dia ? ev.fin.slice(11, 16) : sumarMinutos(horaSugerida(), 60))
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  const esEvento = tipo === 'evento'
  const fechaDe = () => {
    if (cuando === 'sin') return null
    if (cuando === 'otro') return otraFecha
    const d = new Date()
    d.setDate(d.getDate() + (cuando === 'manana' ? 1 : 0))
    return isoLocal(d)
  }
  const horaFin = duracion === 'otra' ? fin : sumarMinutos(inicio, duracion)

  const guardar = async (e) => {
    e?.preventDefault()
    const nombre = titulo.trim()
    if (!nombre || enviando) return
    setEnviando(true)
    setError('')
    try {
      if (esEvento) {
        const cuerpo = {
          titulo: nombre,
          fecha: soloTitulo ? null : fechaDe(),
          todo_el_dia: todoElDia,
          hora_inicio: todoElDia ? null : inicio,
          hora_fin: todoElDia ? null : horaFin,
        }
        if (editando) await enviar('/api/tablero_vida/eventos/editar', { ...cuerpo, id: ev.id, calendario_id: ev.calendario_id })
        else await enviar('/api/tablero_vida/eventos', cuerpo)
      } else if (editando) {
        await enviar('/api/tablero_vida/tareas/editar', { id: ta.id, lista_id: ta.lista_id, titulo: nombre, fecha: fechaDe() })
      } else {
        await enviar('/api/tablero_vida/tareas', { titulo: nombre, fecha: fechaDe() })
      }
      onGuardado(tipo)
    } catch (err) {
      setError(err.message)
      setEnviando(false)
    }
  }

  const opcionesFecha = [
    ...(esEvento ? [] : [{ id: 'sin', label: 'Sin fecha' }]),
    { id: 'hoy', label: 'Hoy' },
    { id: 'manana', label: 'Mañana' },
    { id: 'otro', label: 'Otro día' },
  ]

  return (
    <Sheet titulo={`${editando ? 'Editar' : 'Nuevo'} ${esEvento ? 'evento' : 'tarea'}`.replace('Nuevo tarea', 'Nueva tarea')} onCerrar={onCerrar}>
      <form className="sheet__grupo" style={{ gap: '1.25rem' }} onSubmit={guardar}>
        {!editando && (
          <Chips
            etiqueta="Qué quieres añadir"
            valor={tipo}
            opciones={[{ id: 'tarea', label: 'Tarea' }, { id: 'evento', label: 'Evento' }]}
            onCambiar={(t) => { setTipo(t); if (t === 'evento' && cuando === 'sin') setCuando('hoy'); setError('') }}
          />
        )}

        <input
          className="sheet__campo"
          type="text"
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          placeholder={esEvento ? 'Nombre del evento' : '¿Qué hay que hacer?'}
          aria-label={esEvento ? 'Nombre del evento' : 'Nombre de la tarea'}
          maxLength={200}
          enterKeyHint="done"
          autoComplete="off"
          autoFocus
        />

        {soloTitulo ? (
          <p className="sheet__nota">Este evento dura varios días: aquí solo puedes cambiar el nombre. Para moverlo, usa Google Calendar.</p>
        ) : (
          <>
            <Chips etiqueta={esEvento ? 'Día' : 'Para cuándo'} valor={cuando} opciones={opcionesFecha} onCambiar={setCuando} />
            {cuando === 'otro' && (
              <input className="sheet__fecha" type="date" value={otraFecha} onChange={(e) => setOtraFecha(e.target.value)} aria-label="Fecha" required />
            )}

            {esEvento && (
              <>
                <Chips
                  etiqueta="Duración"
                  valor={todoElDia ? 'dia' : duracion}
                  opciones={[...DURACIONES, { id: 'otra', label: 'Otra' }, { id: 'dia', label: 'Todo el día' }]}
                  onCambiar={(d) => (d === 'dia' ? setTodoElDia(true) : (setTodoElDia(false), setDuracion(d)))}
                />
                {!todoElDia && (
                  <div className="sheet__fila">
                    <div className="sheet__grupo">
                      <label className="sheet__etiqueta" htmlFor="nuevo-hora">Empieza a las</label>
                      <input id="nuevo-hora" className="sheet__fecha" type="time" value={inicio} onChange={(e) => setInicio(e.target.value)} required />
                    </div>
                    {duracion === 'otra' && (
                      <div className="sheet__grupo">
                        <label className="sheet__etiqueta" htmlFor="nuevo-fin">Termina a las</label>
                        <input id="nuevo-fin" className="sheet__fecha" type="time" value={fin} onChange={(e) => setFin(e.target.value)} required />
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </>
        )}

        {error && <p className="sheet__error" role="alert">{error}</p>}

        <div className="sheet__acciones">
          <button type="button" className="sheet__boton sheet__boton--sec" onClick={onCerrar}>Cancelar</button>
          <button type="submit" className="sheet__boton sheet__boton--pri" disabled={!titulo.trim() || enviando}>
            {enviando ? 'Guardando…' : editando ? 'Guardar cambios' : esEvento ? 'Crear evento' : 'Crear tarea'}
          </button>
        </div>
      </form>
    </Sheet>
  )
}
