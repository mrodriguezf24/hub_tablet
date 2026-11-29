import { useEffect, useState } from 'react'
import { enviar, useApi } from '../../../core/useApi.js'
import { DIAS } from '../../../core/fechas.js'
import { isoLocal } from '../../tablero_vida/tareas.js'
import Sheet from '../../../components/Sheet/Sheet.jsx'
import Rueda from '../../../components/Rueda/Rueda.jsx'
import SegmentDisplay from '../../../components/SegmentDisplay/SegmentDisplay.jsx'
import { dos } from '../../inicio/relojes/formato.js'
import { diasTexto } from '../../inicio/relojes/useRelojes.js'
import { sonar } from '../../../core/sonidos.js'
import './Habitos.css'

const RUTA = '/api/habitos/habitos'
const AVISOS = [0, 5, 10, 15, 30]
// Lunes primero; X = miércoles para no confundirlo con M (igual que en las alarmas)
const SEMANA = [{ d: 1, l: 'L' }, { d: 2, l: 'M' }, { d: 3, l: 'X' }, { d: 4, l: 'J' }, { d: 5, l: 'V' }, { d: 6, l: 'S' }, { d: 0, l: 'D' }]
const LUN_A_VIE = [1, 2, 3, 4, 5]

const textoDias = (dias) => (dias.length === 0 ? 'Todos los días' : diasTexto(dias))
const toca = (h, ahora) => h.dias.length === 0 || h.dias.includes(ahora.getDay())

function Icono({ nombre }) {
  const d = { mas: 'M12 5v14M5 12h14', check: 'M5 12.5l4.5 4.5L19 7.5', arriba: 'M6 15l6-6 6 6', abajo: 'M6 9l6 6 6-6' }[nombre]
  return (
    <svg viewBox="0 0 24 24" width="1.25rem" height="1.25rem" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

function Editor({ habito, primero, ultimo, onGuardar, onBorrar, onMover, onCerrar }) {
  const [h0, m0] = (habito?.hora ?? '07:00').split(':').map(Number)
  const [h, setH] = useState(h0)
  const [m, setM] = useState(m0)
  const [nombre, setNombre] = useState(habito?.nombre ?? '')
  const [modo, setModo] = useState(habito?.dias.length ? 'elegir' : 'todos')
  const [dias, setDias] = useState(habito?.dias.length ? habito.dias : LUN_A_VIE)
  const [aviso, setAviso] = useState(habito?.avisoMin ?? 0)
  const [error, setError] = useState(null)
  const [confirmar, setConfirmar] = useState(false)
  const [ocupado, setOcupado] = useState(false)

  const alternar = (d) => setDias((a) => (a.includes(d) ? a.filter((x) => x !== d) : [...a, d]))
  const diasFinal = modo === 'todos' ? [] : dias

  const ejecutar = async (f) => {
    setOcupado(true)
    try { await f() } catch (e) { setError(e.message); setOcupado(false) }
  }
  const guardar = () => {
    if (!nombre.trim()) { setError('Pon un nombre al hábito.'); return }
    if (modo === 'elegir' && dias.length === 0) { setError('Elige al menos un día de la semana.'); return }
    ejecutar(() => onGuardar({ nombre: nombre.trim(), hora: `${dos(h)}:${dos(m)}`, dias: diasFinal, avisoMin: aviso }))
  }

  return (
    <Sheet titulo={habito ? 'Editar hábito' : 'Nuevo hábito'} onCerrar={onCerrar} ancho="32rem">
      <div className="sheet__grupo">
        <label className="sheet__etiqueta" htmlFor="habito-nombre">NOMBRE</label>
        <input id="habito-nombre" className="sheet__campo" value={nombre} maxLength={60} placeholder="Desayunar" onChange={(e) => { setNombre(e.target.value); setError(null) }} />
      </div>

      <div className="rm__ruedas rm__ruedas--sheet" role="group" aria-label="Hora">
        <Rueda valor={h} min={0} max={23} etiqueta="Hora" onCambiar={setH} />
        <span className="rm__dospuntos" aria-hidden="true">:</span>
        <Rueda valor={m} min={0} max={59} etiqueta="Minutos" onCambiar={setM} />
      </div>

      <div className="sheet__grupo">
        <span className="sheet__etiqueta">REPETIR</span>
        <div className="sheet__chips" role="radiogroup" aria-label="Repetir">
          <button type="button" role="radio" aria-checked={modo === 'todos'} className="sheet__chip" onClick={() => { setModo('todos'); setError(null) }}>Todos los días</button>
          <button type="button" role="radio" aria-checked={modo === 'elegir'} className="sheet__chip" onClick={() => { setModo('elegir'); setError(null) }}>Elegir días</button>
        </div>
        {modo === 'elegir' && (
          <div className="sheet__chips" role="group" aria-label="Días de la semana">
            {SEMANA.map(({ d, l }) => (
              <button key={d} type="button" role="checkbox" aria-checked={dias.includes(d)} aria-label={DIAS[d]} className="sheet__chip rm__dia" onClick={() => { alternar(d); setError(null) }}>{l}</button>
            ))}
          </div>
        )}
        <p className="sheet__nota">{textoDias(diasFinal)}</p>
      </div>

      <div className="sheet__grupo">
        <span className="sheet__etiqueta">AVISO PREVIO</span>
        <div className="sheet__chips" role="radiogroup" aria-label="Aviso previo">
          {AVISOS.map((min) => (
            <button key={min} type="button" role="radio" aria-checked={aviso === min} className="sheet__chip" onClick={() => setAviso(min)}>
              {min === 0 ? 'Sin aviso' : `${min} min`}
            </button>
          ))}
        </div>
        <p className="sheet__nota">{aviso === 0 ? 'No suena ninguna alarma.' : `Sale la pantalla de alarma ${aviso} min antes de la hora.`}</p>
      </div>

      {habito && (
        <div className="sheet__grupo">
          <span className="sheet__etiqueta">POSICIÓN EN LA LISTA</span>
          <div className="sheet__chips">
            <button type="button" className="sheet__chip ha__mover" disabled={primero || ocupado} onClick={() => ejecutar(async () => { await onMover(-1); setOcupado(false) })}><Icono nombre="arriba" /> Subir</button>
            <button type="button" className="sheet__chip ha__mover" disabled={ultimo || ocupado} onClick={() => ejecutar(async () => { await onMover(1); setOcupado(false) })}><Icono nombre="abajo" /> Bajar</button>
          </div>
        </div>
      )}

      {error && <p className="sheet__error" role="alert">{error}</p>}

      <div className="sheet__acciones">
        {habito && !confirmar && <button type="button" className="sheet__boton sheet__boton--peligro" onClick={() => setConfirmar(true)}>Eliminar</button>}
        {habito && confirmar && <button type="button" className="sheet__boton sheet__boton--peligro" disabled={ocupado} onClick={() => ejecutar(onBorrar)}>¿Seguro? Eliminar</button>}
        <button type="button" className="sheet__boton sheet__boton--sec" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="sheet__boton sheet__boton--pri" disabled={ocupado} onClick={guardar}>Guardar</button>
      </div>
    </Sheet>
  )
}

/** Página Hábitos: el horario del día a día, cada hábito con su hora, sus días y un aviso previo opcional. */
export default function Habitos({ ahora, onCambio }) {
  const api = useApi(RUTA, 60000)
  const [local, setLocal] = useState(null) // la respuesta de la última acción manda hasta que llega el dato fresco
  useEffect(() => { setLocal(null) }, [api.actualizado])
  const lista = (local ?? api.data)?.habitos ?? null
  const [editor, setEditor] = useState(null) // null | { nuevo: true } | { id }
  const [fallo, setFallo] = useState(null)

  const llamar = async (sufijo, cuerpo) => {
    const r = await enviar(RUTA + sufijo, cuerpo)
    setLocal(r)
    setFallo(null)
    onCambio?.() // el resto de la app (las alarmas) pide la lista otra vez
    return r
  }
  const marcar = async (h, hecho) => {
    try { await llamar('/hecho', { id: h.id, hecho }); if (hecho) sonar('ui-hecho') } catch (e) { setFallo(e.message); api.recargar() }
  }

  const hoy = isoLocal(ahora)
  const hora = `${dos(ahora.getHours())}:${dos(ahora.getMinutes())}`
  const deHoy = lista ? lista.filter((h) => toca(h, ahora)) : []
  const hechos = deHoy.filter((h) => h.hecho === hoy).length
  // El siguiente: el primero de hoy sin hacer cuya hora aún no pasó
  const siguiente = deHoy.find((h) => h.hecho !== hoy && h.hora >= hora)?.id
  const enEdicion = editor?.id ? lista?.find((h) => h.id === editor.id) : null
  const pos = enEdicion ? lista.indexOf(enEdicion) : -1
  // Si el hábito que se editaba desapareció (otro dispositivo), el diálogo se cierra
  useEffect(() => { if (editor?.id && lista && !enEdicion) setEditor(null) }, [editor, lista, enEdicion])

  return (
    <main className="ha">
      <div className="ha__barra">
        {lista && lista.length > 0 ? (
          <p className="ha__resumen" aria-live="polite">
            {deHoy.length === 0 ? 'Hoy no toca ninguno' : <><b>{hechos}</b> de {deHoy.length} {deHoy.length === 1 ? 'hecho' : 'hechos'} hoy</>}
          </p>
        ) : <span />}
        <button type="button" className="ha__nuevo" onClick={() => setEditor({ nuevo: true })}><Icono nombre="mas" /> Nuevo hábito</button>
      </div>

      {fallo && (
        <p className="ha__fallo" role="alert">{fallo} <button type="button" className="ha__enlace" onClick={() => setFallo(null)}>Cerrar</button></p>
      )}
      {!lista && !api.error && <p className="ha__estado">Cargando hábitos…</p>}
      {!lista && api.error && <p className="ha__estado ha__estado--error" role="alert">{api.error}</p>}

      {lista && lista.length === 0 && (
        <section className="ha__vacio" aria-label="Sin hábitos">
          <h2 className="ha__vacio-titulo">Aún no tienes hábitos</h2>
          <p className="ha__vacio-txt">Añade lo que quieres hacer cada día, como despertar a las 6 o desayunar a las 7:30, y pide un aviso antes de la hora.</p>
          <button type="button" className="ha__nuevo" onClick={() => setEditor({ nuevo: true })}><Icono nombre="mas" /> Añadir el primero</button>
        </section>
      )}

      {lista && lista.length > 0 && (
        <ul className="ha__lista" aria-label="Hábitos">
          {lista.map((h) => {
            const hecho = h.hecho === hoy
            const hoyToca = toca(h, ahora)
            return (
              <li key={h.id} className={'ha__fila' + (hecho ? ' is-hecho' : '') + (hoyToca ? '' : ' is-fuera') + (h.id === siguiente ? ' is-sig' : '')}>
                <button type="button" className="ha__cuerpo" onClick={() => setEditor({ id: h.id })} aria-label={`Editar hábito ${h.nombre}, ${h.hora}`}>
                  <span className="ha__hora"><SegmentDisplay value={h.hora} size="2.25rem" gap={0.1} /></span>
                  <span className="ha__txt">
                    <span className="ha__nombre">{h.nombre}</span>
                    <span className="ha__sub">
                      {textoDias(h.dias)}{h.avisoMin > 0 ? ` · aviso ${h.avisoMin} min` : ''}{!hoyToca ? ' · hoy no toca' : ''}
                    </span>
                  </span>
                  {h.id === siguiente && <span className="ha__tag">Siguiente</span>}
                </button>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={hecho}
                  aria-label={`${h.nombre}: hecho hoy`}
                  disabled={!hoyToca}
                  className={'ha__check' + (hecho ? ' is-on' : '')}
                  onClick={() => marcar(h, !hecho)}
                >
                  {hecho && <Icono nombre="check" />}
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {editor && (editor.nuevo || enEdicion) && (
        <Editor
          key={editor.id ?? 'nuevo'}
          habito={enEdicion}
          primero={pos === 0}
          ultimo={lista && pos === lista.length - 1}
          onGuardar={async (d) => { await llamar(enEdicion ? '/editar' : '', enEdicion ? { id: enEdicion.id, ...d } : d); setEditor(null) }}
          onBorrar={async () => { await llamar('/borrar', { id: enEdicion.id }); setEditor(null) }}
          onMover={(delta) => llamar('/mover', { id: enEdicion.id, delta })}
          onCerrar={() => setEditor(null)}
        />
      )}
    </main>
  )
}
