import { useEffect, useState } from 'react'
import Sheet from '../../../components/Sheet/Sheet.jsx'
import { ESTADOS_RECURSO, TIPOS } from './arbol.js'

const vacio = () => ({ tipo: 'curso', titulo: '', enlace: '', estado: 'planeado', hecho: 0, total: 0 })
const num = (v) => Math.max(0, Math.min(100000, parseInt(v, 10) || 0))

/** Crear o editar una habilidad: nombre, rama, qué necesita antes y sus recursos. */
export default function Editor({ inicial, nodos, ramas, ramaInicial, onGuardar, onBorrar, onCerrar }) {
  const editando = Boolean(inicial?.id)
  const [nombre, setNombre] = useState(inicial?.nombre ?? '')
  const [rama, setRama] = useState(inicial?.rama ?? ramaInicial ?? ramas[0]?.id ?? '')
  const [requiere, setRequiere] = useState(inicial?.requiere ?? [])
  const [recursos, setRecursos] = useState(inicial?.recursos ?? [])
  const [nota, setNota] = useState(inicial?.nota ?? '')
  const [error, setError] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [seguro, setSeguro] = useState(false)

  // El "¿Seguro?" del borrado se retira solo si no se confirma
  useEffect(() => {
    if (!seguro) return
    const id = setTimeout(() => setSeguro(false), 4000)
    return () => clearTimeout(id)
  }, [seguro])

  const posibles = nodos.filter((n) => n.id !== inicial?.id)
  const alternar = (id) => { setRequiere((r) => (r.includes(id) ? r.filter((x) => x !== id) : [...r, id])); setError(null) }
  const cambiaRec = (i, patch) => { setRecursos((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r))); setError(null) }

  const guardar = async () => {
    if (!nombre.trim()) { setError('Pon el nombre de la habilidad.'); return }
    if (recursos.some((r) => !r.titulo.trim())) { setError('Cada recurso necesita un nombre.'); return }
    if (recursos.some((r) => r.enlace.trim() && !/^https?:\/\//i.test(r.enlace.trim()))) { setError('Los enlaces deben empezar por http:// o https://.'); return }
    if (recursos.some((r) => r.total > 0 && r.hecho > r.total)) { setError('Lo hecho no puede superar el total.'); return }
    setGuardando(true)
    try {
      await onGuardar({ ...(inicial ?? {}), nombre, rama, requiere, nota, dominada: inicial?.dominada ?? false, recursos })
    } catch (e) { setError(e.message); setGuardando(false) }
  }
  const borrar = async () => {
    if (!seguro) { setSeguro(true); return }
    setGuardando(true)
    try { await onBorrar() } catch (e) { setError(e.message); setGuardando(false) }
  }

  return (
    <Sheet titulo={editando ? 'Editar habilidad' : 'Nueva habilidad'} onCerrar={onCerrar} ancho="44rem">
      <div className="sheet__grupo">
        <label className="sheet__etiqueta" htmlFor="hb-nombre">NOMBRE</label>
        <input id="hb-nombre" className="sheet__campo" value={nombre} maxLength={60} placeholder="Ej. Redes industriales" onChange={(e) => { setNombre(e.target.value); setError(null) }} />
      </div>

      <div className="sheet__grupo">
        <span className="sheet__etiqueta">RAMA</span>
        <div className="sheet__chips" role="radiogroup" aria-label="Rama">
          {ramas.map((r) => (
            <button key={r.id} type="button" role="radio" aria-checked={rama === r.id} className="sheet__chip" onClick={() => { setRama(r.id); setError(null) }}>{r.label}</button>
          ))}
        </div>
      </div>

      <div className="sheet__grupo">
        <span className="sheet__etiqueta">REQUIERE (OPCIONAL)</span>
        {posibles.length === 0
          ? <p className="sheet__nota">Aún no hay otras habilidades.</p>
          : (
            <div className="sheet__chips hb-ed__previos" role="group" aria-label="Habilidades que necesita antes">
              {posibles.map((n) => (
                <button key={n.id} type="button" className="sheet__chip" aria-pressed={requiere.includes(n.id)} onClick={() => alternar(n.id)}>{n.nombre}</button>
              ))}
            </div>
          )}
      </div>

      <div className="sheet__grupo">
        <span className="sheet__etiqueta">RECURSOS: CURSOS, LIBROS, PRÁCTICAS</span>
        {recursos.map((r, i) => (
          <fieldset key={i} className="hb-ed__rec">
            <legend className="hb-ed__leyenda">Recurso {i + 1}</legend>
            <div className="sheet__chips" role="radiogroup" aria-label="Tipo">
              {TIPOS.map((t) => <button key={t.id} type="button" role="radio" aria-checked={r.tipo === t.id} className="sheet__chip" onClick={() => cambiaRec(i, { tipo: t.id })}>{t.label}</button>)}
            </div>
            <input className="sheet__campo" aria-label="Nombre del recurso" value={r.titulo} maxLength={100} placeholder="Nombre (ej. Curso de PLC en Udemy)" onChange={(e) => cambiaRec(i, { titulo: e.target.value })} />
            <input className="sheet__campo" aria-label="Enlace del recurso" type="url" inputMode="url" value={r.enlace} maxLength={500} placeholder="Enlace (opcional)" onChange={(e) => cambiaRec(i, { enlace: e.target.value })} />
            <div className="sheet__fila">
              <div className="sheet__chips" role="radiogroup" aria-label="Estado">
                {ESTADOS_RECURSO.map((s) => <button key={s.id} type="button" role="radio" aria-checked={r.estado === s.id} className="sheet__chip" onClick={() => cambiaRec(i, { estado: s.id })}>{s.label}</button>)}
              </div>
              <div className="hb-ed__medida">
                <input className="sheet__campo" aria-label="Hecho" inputMode="numeric" value={r.hecho || ''} placeholder="Hecho" onChange={(e) => cambiaRec(i, { hecho: num(e.target.value) })} />
                <span aria-hidden="true">/</span>
                <input className="sheet__campo" aria-label="Total (lecciones, páginas…)" inputMode="numeric" value={r.total || ''} placeholder="Total" onChange={(e) => cambiaRec(i, { total: num(e.target.value) })} />
              </div>
            </div>
            <button type="button" className="sheet__boton sheet__boton--sec" onClick={() => setRecursos((rs) => rs.filter((_, j) => j !== i))}>Quitar este recurso</button>
          </fieldset>
        ))}
        {recursos.length < 12 && (
          <button type="button" className="sheet__boton sheet__boton--sec" onClick={() => setRecursos((rs) => [...rs, vacio()])}>Añadir recurso</button>
        )}
      </div>

      <div className="sheet__grupo">
        <label className="sheet__etiqueta" htmlFor="hb-nota">NOTA (OPCIONAL)</label>
        <textarea id="hb-nota" className="sheet__campo" rows={3} value={nota} maxLength={500} placeholder="Por qué la quieres aprender, qué proyecto la usa…" onChange={(e) => setNota(e.target.value)} />
      </div>

      {error && <p className="sheet__error" role="alert">{error}</p>}

      <div className="sheet__acciones">
        {editando && (
          <button type="button" className="sheet__boton sheet__boton--peligro" onClick={borrar} disabled={guardando} aria-live="polite">
            {seguro ? '¿Seguro? Eliminar' : 'Eliminar'}
          </button>
        )}
        <button type="button" className="sheet__boton sheet__boton--sec" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="sheet__boton sheet__boton--pri" onClick={guardar} disabled={guardando}>{editando ? 'Guardar' : 'Añadir'}</button>
      </div>
    </Sheet>
  )
}
