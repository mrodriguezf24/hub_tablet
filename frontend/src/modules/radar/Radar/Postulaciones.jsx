import { useEffect, useState } from 'react'
import Sheet from '../../../components/Sheet/Sheet.jsx'
import { MES_CORTO } from '../../../core/fechas.js'

const EXTERNO = { target: '_blank', rel: 'noopener noreferrer' }

export const ESTADOS = [
  { id: 'guardada', label: 'Por aplicar' },
  { id: 'enviada', label: 'Enviada' },
  { id: 'contacto', label: 'Me contactaron' },
  { id: 'entrevista', label: 'Entrevista' },
  { id: 'oferta', label: 'Oferta' },
  { id: 'rechazada', label: 'Rechazada' },
]
const NOMBRE_ESTADO = Object.fromEntries(ESTADOS.map((e) => [e.id, e.label]))
const ACTIVAS = ['enviada', 'contacto', 'entrevista']
const DIAS_SIN_RESPUESTA = 14

/** Hoy en hora local como AAAA-MM-DD (toISOString daría el día en UTC). */
const hoyISO = (ahora) => new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()).toLocaleDateString('sv')

/** Días enteros desde una fecha AAAA-MM-DD hasta hoy. */
function diasDesde(fecha, ahora) {
  const [a, m, d] = fecha.split('-').map(Number)
  return Math.round((new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()) - new Date(a, m - 1, d)) / 86400000)
}

function cuandoAplicaste(fecha, ahora, verbo = 'Aplicaste') {
  const n = diasDesde(fecha, ahora)
  const [, m, d] = fecha.split('-').map(Number)
  const hace = n <= 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${n} días`
  return `${verbo} ${n <= 1 ? hace : `el ${d} ${MES_CORTO[m - 1].toLowerCase()} (${hace})`}`
}

function Tarjeta({ p, ahora, onEditar }) {
  const dias = diasDesde(p.fecha, ahora)
  const sinRespuesta = p.estado === 'enviada' && dias >= DIAS_SIN_RESPUESTA
  return (
    <li className="rd__post">
      <button type="button" className="rd__post-main" onClick={onEditar}>
        <span className="rd__post-cab">
          <span className="rd__post-puesto">{p.puesto}</span>
          <span className={`rd__estado rd__estado--${p.estado}`}>{NOMBRE_ESTADO[p.estado]}</span>
        </span>
        <span className="rd__post-meta">{[p.empresa, p.portal].filter(Boolean).join(' · ') || 'Sin empresa'}</span>
        <span className="rd__post-meta">
          {cuandoAplicaste(p.fecha, ahora, p.estado === 'guardada' ? 'Guardaste' : 'Aplicaste')}
          {sinRespuesta && <span className="rd__post-aviso"> · sin respuesta</span>}
        </span>
        {p.nota && <span className="rd__post-nota">{p.nota}</span>}
      </button>
      {p.enlace && <a className="rd__post-enlace" href={p.enlace} {...EXTERNO} aria-label={`Abrir la oferta de ${p.puesto}`}>Ver oferta</a>}
    </li>
  )
}

/** Lista de postulaciones con filtro por estado. */
export default function Postulaciones({ api, ahora, onNueva, onEditar }) {
  const [filtro, setFiltro] = useState('todas')
  const lista = [...(api.data?.postulaciones ?? [])].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creada.localeCompare(a.creada))

  const cuenta = (id) => lista.filter((p) => (id === 'todas' ? true : id === 'activas' ? ACTIVAS.includes(p.estado) : p.estado === id)).length
  const opciones = [{ id: 'todas', label: 'Todas' }, { id: 'guardada', label: 'Por aplicar' }, { id: 'activas', label: 'En curso' }, ...ESTADOS.filter((e) => ['oferta', 'rechazada'].includes(e.id))]
  const visible = lista.filter((p) => (filtro === 'todas' ? true : filtro === 'activas' ? ACTIVAS.includes(p.estado) : p.estado === filtro))

  return (
    <>
      <div className="rd__filtros">
        <div className="rd__chips" role="radiogroup" aria-label="Estado de las postulaciones">
          {opciones.map((o) => (
            <button key={o.id} type="button" role="radio" aria-checked={filtro === o.id} className="rd__chip" onClick={() => setFiltro(o.id)}>
              {o.label}<span className="rd__chip-n">{cuenta(o.id)}</span>
            </button>
          ))}
        </div>
        <button type="button" className="rd__nueva" onClick={() => onNueva('guardada')}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 4h10v16l-5-3.5L7 20z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" /></svg>
          Guardar vacante
        </button>
        <button type="button" className="rd__nueva" onClick={() => onNueva('enviada')}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>
          Nueva postulación
        </button>
      </div>

      <div className="rd__scroll">
        {api.error && !api.data && <p className="rd__vacio rd__vacio--error" role="alert">{api.error}</p>}
        {!api.data && !api.error && <p className="rd__vacio">Cargando…</p>}
        {api.data && lista.length === 0 && (
          <p className="rd__vacio">Aún no hay nada. Guarda una vacante para aplicar después, o apunta una postulación que ya enviaste.</p>
        )}
        {api.data && lista.length > 0 && visible.length === 0 && <p className="rd__vacio">No hay postulaciones con este estado.</p>}
        {visible.length > 0 && (
          <ul className="rd__items rd__items--post">
            {visible.map((p) => <Tarjeta key={p.id} p={p} ahora={ahora} onEditar={() => onEditar(p)} />)}
          </ul>
        )}
      </div>
    </>
  )
}

/** Crear o editar una postulación. `inicial` puede traer datos previos (de una oferta) o una postulación existente. */
export function EditorPostulacion({ inicial, ahora, portales, onGuardar, onBorrar, onCerrar }) {
  const editando = Boolean(inicial?.id)
  const [puesto, setPuesto] = useState(inicial?.puesto ?? '')
  const [empresa, setEmpresa] = useState(inicial?.empresa ?? '')
  const [portal, setPortal] = useState(inicial?.portal ?? '')
  const [enlace, setEnlace] = useState(inicial?.enlace ?? '')
  const [fecha, setFecha] = useState(inicial?.fecha ?? hoyISO(ahora))
  const [estado, setEstado] = useState(inicial?.estado ?? 'enviada')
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

  const cambia = (set) => (e) => { set(e.target.value); setError(null) }

  const guardar = async () => {
    if (!puesto.trim()) { setError('Pon el nombre del puesto.'); return }
    if (enlace.trim() && !/^https?:\/\//i.test(enlace.trim())) { setError('El enlace debe empezar por http:// o https://.'); return }
    if (!fecha) { setError('Indica la fecha.'); return }
    setGuardando(true)
    try { await onGuardar({ puesto, empresa, portal, enlace, fecha, estado, nota }) } catch (err) { setError(err.message); setGuardando(false) }
  }

  const borrar = async () => {
    if (!seguro) { setSeguro(true); return }
    setGuardando(true)
    try { await onBorrar() } catch (err) { setError(err.message); setGuardando(false) }
  }

  return (
    <Sheet titulo={editando ? 'Editar postulación' : estado === 'guardada' ? 'Guardar vacante' : 'Nueva postulación'} onCerrar={onCerrar} ancho="40rem">
      <div className="sheet__grupo">
        <label className="sheet__etiqueta" htmlFor="po-puesto">PUESTO</label>
        <input id="po-puesto" className="sheet__campo" value={puesto} maxLength={100} placeholder="Ej. Ingeniero de automatización" onChange={cambia(setPuesto)} />
      </div>

      <div className="sheet__fila">
        <div className="sheet__grupo">
          <label className="sheet__etiqueta" htmlFor="po-empresa">EMPRESA</label>
          <input id="po-empresa" className="sheet__campo" value={empresa} maxLength={80} onChange={cambia(setEmpresa)} />
        </div>
        <div className="sheet__grupo">
          <label className="sheet__etiqueta" htmlFor="po-fecha">{estado === 'guardada' ? 'GUARDADA EL' : 'APLICASTE EL'}</label>
          <input id="po-fecha" className="sheet__fecha" type="date" max={hoyISO(ahora)} value={fecha} onChange={cambia(setFecha)} />
        </div>
      </div>

      <div className="sheet__grupo">
        <label className="sheet__etiqueta" htmlFor="po-portal">PORTAL</label>
        <input id="po-portal" className="sheet__campo" value={portal} maxLength={40} placeholder="Dónde la viste o aplicaste" onChange={cambia(setPortal)} />
        <div className="sheet__chips" role="group" aria-label="Portales habituales">
          {portales.map((n) => (
            <button key={n} type="button" className="sheet__chip" aria-pressed={portal === n} onClick={() => { setPortal(n); setError(null) }}>{n}</button>
          ))}
        </div>
      </div>

      <div className="sheet__grupo">
        <span className="sheet__etiqueta">ESTADO</span>
        <div className="sheet__chips" role="radiogroup" aria-label="Estado">
          {ESTADOS.map((e) => (
            <button key={e.id} type="button" role="radio" aria-checked={estado === e.id} className="sheet__chip" onClick={() => { setEstado(e.id); setError(null) }}>{e.label}</button>
          ))}
        </div>
      </div>

      <div className="sheet__grupo">
        <label className="sheet__etiqueta" htmlFor="po-enlace">ENLACE A LA OFERTA (OPCIONAL)</label>
        <input id="po-enlace" className="sheet__campo" type="url" inputMode="url" value={enlace} maxLength={500} placeholder="https://" onChange={cambia(setEnlace)} />
      </div>

      <div className="sheet__grupo">
        <label className="sheet__etiqueta" htmlFor="po-nota">NOTA (OPCIONAL)</label>
        <textarea id="po-nota" className="sheet__campo rd__campo-nota" rows={3} value={nota} maxLength={500} placeholder="Contacto, fecha de la entrevista, sueldo…" onChange={cambia(setNota)} />
      </div>

      {error && <p className="sheet__error" role="alert">{error}</p>}

      <div className="sheet__acciones">
        {editando && (
          <button type="button" className="sheet__boton sheet__boton--peligro" onClick={borrar} disabled={guardando} aria-live="polite">
            {seguro ? '¿Seguro? Eliminar' : 'Eliminar'}
          </button>
        )}
        <button type="button" className="sheet__boton sheet__boton--sec" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="sheet__boton sheet__boton--pri" onClick={guardar} disabled={guardando}>
          {editando ? 'Guardar' : estado === 'guardada' ? 'Guardar vacante' : 'Apuntar'}
        </button>
      </div>
    </Sheet>
  )
}
