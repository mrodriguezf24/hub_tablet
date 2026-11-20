import { useEffect, useState } from 'react'
import Sheet from '../../../components/Sheet/Sheet.jsx'
import { MESES } from '../../../core/fechas.js'
import { PLANTILLAS } from '../plantillas.js'
import { ritmoDe } from '../progreso.js'

const TIPOS = [
  { id: 'dias', label: 'Cada N días' },
  { id: 'usos', label: 'Por usos' },
  { id: 'fecha', label: 'Cada año' },
]
const ATAJOS_DIAS = [1, 3, 7, 14, 30, 90, 180, 365]
const ATAJOS_USOS = [3, 5, 10, 20]
const diasDelMes = (mes) => new Date(2024, mes, 0).getDate() // 2024 es bisiesto: el 29 de febrero vale

function Atajos({ valores, actual, unidad, onElegir }) {
  return (
    <div className="sheet__chips" role="group" aria-label="Valores habituales">
      {valores.map((v) => (
        <button key={v} type="button" className="sheet__chip" aria-pressed={String(actual) === String(v)} onClick={() => onElegir(v)}>
          {v} {unidad}
        </button>
      ))}
    </div>
  )
}

/**
 * Crear una rutina (con plantillas para empezar rápido) o editar una existente.
 * Al editar también se puede marcarla como hecha (alternativa accesible a mantener el dedo),
 * deshacer la última vez, ajustarla a tu ritmo real y eliminarla.
 */
export default function Editor({ rutina, estado, ahora, horaDefecto, onGuardar, onBorrar, onHecha, onDeshacer, onCerrar }) {
  const editando = Boolean(rutina)
  const regla = rutina?.regla
  const [nombre, setNombre] = useState(rutina?.nombre ?? '')
  const [tipo, setTipo] = useState(regla?.tipo ?? 'dias')
  const [cadaDias, setCadaDias] = useState(String(regla?.tipo === 'dias' ? regla.cada : 7))
  const [cadaUsos, setCadaUsos] = useState(String(regla?.tipo === 'usos' ? regla.cada : 5))
  const [mes, setMes] = useState(regla?.tipo === 'fecha' ? regla.mes : new Date().getMonth() + 1)
  const [dia, setDia] = useState(String(regla?.tipo === 'fecha' ? regla.dia : 1))
  const [hora, setHora] = useState(rutina?.hora ?? horaDefecto)
  const [ultima, setUltima] = useState('')
  const [error, setError] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [seguro, setSeguro] = useState(false)

  // El "¿Seguro?" del borrado se retira solo si no se confirma
  useEffect(() => {
    if (!seguro) return
    const id = setTimeout(() => setSeguro(false), 4000)
    return () => clearTimeout(id)
  }, [seguro])

  const ritmo = editando ? ritmoDe(rutina, estado) : null
  const hoyISO = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()).toLocaleDateString('sv') // AAAA-MM-DD en hora local

  const aplicarPlantilla = (p) => {
    setNombre(p.nombre)
    setTipo(p.regla.tipo)
    if (p.regla.tipo === 'dias') setCadaDias(String(p.regla.cada))
    if (p.regla.tipo === 'usos') setCadaUsos(String(p.regla.cada))
    if (p.regla.tipo === 'fecha') { setMes(p.regla.mes); setDia(String(p.regla.dia)) }
    setError(null)
  }

  const armar = () => {
    const limpio = nombre.trim()
    if (!limpio) return { error: 'Ponle un nombre a la rutina.' }
    if (tipo === 'fecha') {
      const d = Number(dia)
      if (!Number.isInteger(d) || d < 1 || d > diasDelMes(mes)) return { error: `${MESES[mes - 1].replace(/^./, (c) => c.toUpperCase())} no tiene día ${dia || '…'}.` }
      return { datos: { nombre: limpio, hora, regla: { tipo, mes, dia: d } } }
    }
    const n = Number(tipo === 'dias' ? cadaDias : cadaUsos)
    const max = tipo === 'dias' ? 3650 : 1000
    if (!Number.isInteger(n) || n < 1 || n > max) return { error: `Escribe un número entre 1 y ${max} ${tipo === 'dias' ? 'días' : 'usos'}.` }
    return { datos: { nombre: limpio, hora, regla: { tipo, cada: n } } }
  }

  const guardar = async () => {
    const { error: e, datos } = armar()
    if (e) { setError(e); return }
    if (!editando && ultima && tipo !== 'usos') datos.ultima = ultima
    setGuardando(true)
    try { await onGuardar(datos) } catch (err) { setError(err.message); setGuardando(false) }
  }

  const sugerir = async () => {
    if (!ritmo?.sugerencia || rutina.regla.tipo === 'fecha') return
    setGuardando(true)
    try { await onGuardar({ nombre: rutina.nombre, hora: rutina.hora, regla: { tipo: rutina.regla.tipo, cada: ritmo.sugerencia } }) } catch (err) { setError(err.message); setGuardando(false) }
  }

  const usaHora = tipo !== 'usos'

  return (
    <Sheet titulo={editando ? 'Editar rutina' : 'Nueva rutina'} onCerrar={onCerrar} ancho="40rem">
      {editando && (
        <div className="ru__ahora">
          <p className="ru__ahora-txt"><strong>{estado.reglaTexto}.</strong> {estado.texto}. {estado.ultimaTexto}.</p>
          <div className="ru__ahora-acciones">
            <button type="button" className="sheet__boton sheet__boton--pri" onClick={onHecha}>Marcar como hecha ahora</button>
            {rutina.historial.length > 0 && <button type="button" className="sheet__boton sheet__boton--sec" onClick={onDeshacer}>Deshacer la última vez</button>}
          </div>
          {ritmo && (
            <p className="ru__sugerencia">
              {ritmo.texto.replace('Tu ritmo real', 'Tu ritmo real (últimas ' + ritmo.veces + ' veces)')}.
              {ritmo.sugerencia && rutina.regla.tipo !== 'fecha' && (
                <> ¿Ajustar la rutina a {ritmo.sugerencia} {rutina.regla.tipo === 'dias' ? 'días' : 'usos'}?{' '}
                  <button type="button" className="ru__enlace" onClick={sugerir} disabled={guardando}>Ajustar</button></>
              )}
            </p>
          )}
        </div>
      )}

      {!editando && (
        <div className="sheet__grupo">
          <span className="sheet__etiqueta">EMPEZAR CON UNA PLANTILLA</span>
          <div className="sheet__chips ru__plantillas-editor" role="group" aria-label="Plantillas">
            {PLANTILLAS.map((p) => (
              <button key={p.nombre} type="button" className="sheet__chip" onClick={() => aplicarPlantilla(p)}>{p.nombre}</button>
            ))}
          </div>
        </div>
      )}

      <div className="sheet__grupo">
        <label className="sheet__etiqueta" htmlFor="ru-nombre">NOMBRE</label>
        <input id="ru-nombre" className="sheet__campo" value={nombre} maxLength={60} placeholder="Nombre de la rutina" onChange={(e) => { setNombre(e.target.value); setError(null) }} />
      </div>

      <div className="sheet__grupo">
        <span className="sheet__etiqueta">SE REPITE</span>
        <div className="sheet__chips" role="radiogroup" aria-label="Se repite">
          {TIPOS.map((t) => (
            <button key={t.id} type="button" role="radio" aria-checked={tipo === t.id} className="sheet__chip" onClick={() => { setTipo(t.id); setError(null) }}>{t.label}</button>
          ))}
        </div>
      </div>

      {tipo === 'dias' && (
        <div className="sheet__grupo">
          <label className="sheet__etiqueta" htmlFor="ru-cada">CADA CUÁNTOS DÍAS</label>
          <input id="ru-cada" className="sheet__campo ru__numero" type="number" inputMode="numeric" min={1} max={3650} value={cadaDias} onChange={(e) => { setCadaDias(e.target.value); setError(null) }} />
          <Atajos valores={ATAJOS_DIAS} actual={cadaDias} unidad={'d'} onElegir={(v) => setCadaDias(String(v))} />
        </div>
      )}
      {tipo === 'usos' && (
        <div className="sheet__grupo">
          <label className="sheet__etiqueta" htmlFor="ru-usos">CADA CUÁNTOS USOS</label>
          <input id="ru-usos" className="sheet__campo ru__numero" type="number" inputMode="numeric" min={1} max={1000} value={cadaUsos} onChange={(e) => { setCadaUsos(e.target.value); setError(null) }} />
          <Atajos valores={ATAJOS_USOS} actual={cadaUsos} unidad={'usos'} onElegir={(v) => setCadaUsos(String(v))} />
          <p className="sheet__nota">Cada vez que uses la máquina, toca "+1 uso" en el widget.</p>
        </div>
      )}
      {tipo === 'fecha' && (
        <div className="sheet__fila">
          <div className="sheet__grupo">
            <label className="sheet__etiqueta" htmlFor="ru-mes">MES</label>
            <select id="ru-mes" className="sheet__campo" value={mes} onChange={(e) => { setMes(Number(e.target.value)); setError(null) }}>
              {MESES.map((m, i) => <option key={m} value={i + 1}>{m.replace(/^./, (c) => c.toUpperCase())}</option>)}
            </select>
          </div>
          <div className="sheet__grupo">
            <label className="sheet__etiqueta" htmlFor="ru-dia">DÍA</label>
            <input id="ru-dia" className="sheet__campo ru__numero" type="number" inputMode="numeric" min={1} max={31} value={dia} onChange={(e) => { setDia(e.target.value); setError(null) }} />
          </div>
        </div>
      )}

      <div className="sheet__fila">
        {usaHora && (
          <div className="sheet__grupo">
            <label className="sheet__etiqueta" htmlFor="ru-hora">VENCE A LAS</label>
            <input id="ru-hora" className="sheet__fecha" type="time" value={hora} onChange={(e) => setHora(e.target.value || horaDefecto)} />
          </div>
        )}
        {!editando && usaHora && (
          <div className="sheet__grupo">
            <label className="sheet__etiqueta" htmlFor="ru-ultima">ÚLTIMA VEZ (OPCIONAL)</label>
            <input id="ru-ultima" className="sheet__fecha" type="date" max={hoyISO} value={ultima} onChange={(e) => setUltima(e.target.value)} />
          </div>
        )}
      </div>
      {!editando && usaHora && <p className="sheet__nota">Sin fecha de última vez, el ciclo cuenta desde hoy.</p>}

      {error && <p className="sheet__error" role="alert">{error}</p>}

      <div className="sheet__acciones">
        {editando && (
          <button type="button" className="sheet__boton sheet__boton--peligro" onClick={() => (seguro ? onBorrar() : setSeguro(true))} aria-live="polite">
            {seguro ? '¿Seguro? Eliminar' : 'Eliminar'}
          </button>
        )}
        <button type="button" className="sheet__boton sheet__boton--sec" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="sheet__boton sheet__boton--pri" onClick={guardar} disabled={guardando}>
          {editando ? 'Guardar' : 'Crear rutina'}
        </button>
      </div>
    </Sheet>
  )
}
