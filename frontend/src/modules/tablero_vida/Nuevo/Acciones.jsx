import { useState } from 'react'
import Sheet from '../../../components/Sheet/Sheet.jsx'
import { enviar } from '../../../core/useApi.js'
import { fechaLarga } from '../../../core/fechas.js'

const texto = { margin: 0, font: '500 1.5rem/1.3 var(--font-ui)', overflowWrap: 'anywhere' }
const detalle = { margin: 0, font: '400 1.0625rem/1.3 var(--font-ui)', color: 'var(--muted)' }

/**
 * Qué hacer con un elemento: acciones principales y "Eliminar" en dos pasos
 * (el segundo pide confirmar, porque no se puede deshacer).
 * `acciones` = botones principales; `eliminar` = () => Promise.
 */
function Acciones({ titulo, onCerrar, cuerpo, acciones, quitarTxt, eliminar, onTerminado }) {
  const [paso, setPaso] = useState('menu') // 'menu' | 'borrar'
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  const ejecutar = async (fn) => {
    setEnviando(true)
    setError('')
    try {
      await fn()
      onTerminado()
    } catch (err) {
      setError(err.message)
      setEnviando(false)
    }
  }

  if (paso === 'borrar') {
    return (
      <Sheet titulo={quitarTxt} onCerrar={onCerrar} ancho="30rem">
        {cuerpo}
        <p style={detalle}>No se puede deshacer.</p>
        {error && <p className="sheet__error" role="alert">{error}</p>}
        <div className="sheet__acciones">
          <button type="button" className="sheet__boton sheet__boton--sec" onClick={() => setPaso('menu')}>Volver</button>
          <button type="button" className="sheet__boton sheet__boton--peligro" onClick={() => ejecutar(eliminar)} disabled={enviando} autoFocus>
            {enviando ? 'Eliminando…' : 'Eliminar'}
          </button>
        </div>
      </Sheet>
    )
  }

  return (
    <Sheet titulo={titulo} onCerrar={onCerrar} ancho="30rem">
      {cuerpo}
      {error && <p className="sheet__error" role="alert">{error}</p>}
      <div className="sheet__acciones">
        <button type="button" className="sheet__boton sheet__boton--peligro" onClick={() => setPaso('borrar')} disabled={enviando}>Eliminar</button>
        {acciones.map((a) => (
          <button
            key={a.label}
            type="button"
            className={'sheet__boton ' + (a.principal ? 'sheet__boton--pri' : 'sheet__boton--sec')}
            onClick={a.onClick ?? (() => ejecutar(a.enviar))}
            disabled={enviando}
            autoFocus={a.principal}
          >
            {enviando && a.enviar ? 'Guardando…' : a.label}
          </button>
        ))}
      </div>
    </Sheet>
  )
}

/** Tocar una tarea: marcar como hecha, editar o eliminar. */
export function AccionesTarea({ tarea, onCerrar, onEditar, onTerminado }) {
  const ref = { id: tarea.id, lista_id: tarea.lista_id }
  return (
    <Acciones
      titulo="Tarea"
      quitarTxt="¿Eliminar esta tarea?"
      onCerrar={onCerrar}
      onTerminado={onTerminado}
      cuerpo={<p style={texto}>{tarea.tarea}</p>}
      acciones={[
        { label: 'Editar', onClick: onEditar },
        { label: 'Hecha', principal: true, enviar: () => enviar('/api/tablero_vida/tareas/completar', ref) },
      ]}
      eliminar={() => enviar('/api/tablero_vida/tareas/eliminar', ref)}
    />
  )
}

/** Tocar un evento: editar o eliminar. */
export function AccionesEvento({ evento, onCerrar, onEditar, onTerminado }) {
  const ref = { id: evento.id, calendario_id: evento.calendario_id }
  const cuando = evento.todo_el_dia ? 'Todo el día' : `${evento.inicio.slice(11, 16)} – ${evento.fin.slice(11, 16)}`
  return (
    <Acciones
      titulo="Evento"
      quitarTxt="¿Eliminar este evento?"
      onCerrar={onCerrar}
      onTerminado={onTerminado}
      cuerpo={
        <div style={{ display: 'grid', gap: '0.5rem' }}>
          <p style={texto}>{evento.titulo}</p>
          <p style={detalle}>{fechaLarga(new Date(evento.inicio))} · {cuando}{evento.calendario ? ` · ${evento.calendario}` : ''}</p>
        </div>
      }
      acciones={[{ label: 'Editar', principal: true, onClick: onEditar }]}
      eliminar={() => enviar('/api/tablero_vida/eventos/eliminar', ref)}
    />
  )
}
