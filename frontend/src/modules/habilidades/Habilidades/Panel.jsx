import { useState } from 'react'
import { ESTADOS_RECURSO, NOMBRE_ESTADO, TIPOS, pctRecurso } from './arbol.js'

const EXTERNO = { target: '_blank', rel: 'noopener noreferrer' }
const NOMBRE_TIPO = Object.fromEntries(TIPOS.map((t) => [t.id, t.label]))
const limita = (v, a, b) => Math.max(a, Math.min(b, v))

function Mini({ nodo, info, onElegir }) {
  return (
    <button type="button" className={`hb-mini hb-mini--${info.estado}`} onClick={() => onElegir(nodo.id)}>
      <span className="hb-mini__punto" aria-hidden="true" />
      <span className="hb-mini__nombre">{nodo.nombre}</span>
      <span className="hb-mini__pct">{info.pct}%</span>
    </button>
  )
}

/** Sin nada seleccionado: lo que estás estudiando y lo que puedes empezar. */
function Resumen({ nodos, estados, onElegir }) {
  const de = (est) => nodos.filter((n) => estados.get(n.id)?.estado === est)
  const curso = de('curso')
  const listas = de('disponible')
  return (
    <>
      <section className="hb-bloque">
        <h3 className="hb-bloque__titulo">Ahora estudiando</h3>
        {curso.length === 0 && <p className="hb-vacio">Nada en curso. Toca una habilidad disponible y empieza uno de sus recursos.</p>}
        <ul className="hb-lista">{curso.map((n) => <li key={n.id}><Mini nodo={n} info={estados.get(n.id)} onElegir={onElegir} /></li>)}</ul>
      </section>
      <section className="hb-bloque">
        <h3 className="hb-bloque__titulo">Listas para empezar</h3>
        {listas.length === 0 && <p className="hb-vacio">No hay habilidades disponibles: domina alguna para desbloquear las siguientes.</p>}
        <ul className="hb-lista">{listas.slice(0, 8).map((n) => <li key={n.id}><Mini nodo={n} info={estados.get(n.id)} onElegir={onElegir} /></li>)}</ul>
        {listas.length > 8 && <p className="hb-vacio">y {listas.length - 8} más en el dial.</p>}
      </section>
    </>
  )
}

function Recurso({ r, onCambia }) {
  const medido = r.total > 0
  return (
    <li className="hb-rec">
      <div className="hb-rec__cab">
        <span className="hb-rec__tipo">{NOMBRE_TIPO[r.tipo]}</span>
        {r.enlace
          ? <a className="hb-rec__titulo" href={r.enlace} {...EXTERNO}>{r.titulo}</a>
          : <span className="hb-rec__titulo">{r.titulo}</span>}
        <span className="hb-rec__pct">{pctRecurso(r)}%</span>
      </div>
      <div className="hb-rec__ctl">
        <div className="hb-seg" role="radiogroup" aria-label={`Estado de ${r.titulo}`}>
          {ESTADOS_RECURSO.map((e) => (
            <button key={e.id} type="button" role="radio" aria-checked={r.estado === e.id} className="hb-seg__b" onClick={() => onCambia({ estado: e.id })}>{e.label}</button>
          ))}
        </div>
        {medido && r.estado !== 'planeado' && (
          <div className="hb-paso" role="group" aria-label="Avance">
            <button type="button" className="hb-paso__b" onClick={() => onCambia({ hecho: r.hecho - 1 })} aria-label="Una menos" disabled={r.hecho <= 0}>−</button>
            <span className="hb-paso__n">{r.hecho}/{r.total}</span>
            <button type="button" className="hb-paso__b" onClick={() => onCambia({ hecho: r.hecho + 1 })} aria-label="Una más" disabled={r.hecho >= r.total}>+</button>
          </div>
        )}
      </div>
    </li>
  )
}

export default function Panel({ nodo, info, nodos, estados, ramas, onElegir, onGuardar, onEditar }) {
  const [error, setError] = useState(null)
  const [ocupado, setOcupado] = useState(false)

  if (!nodo) return <Resumen nodos={nodos} estados={estados} onElegir={onElegir} />

  const rama = ramas.find((r) => r.id === nodo.rama)
  const previos = nodo.requiere.map((id) => nodos.find((n) => n.id === id)).filter(Boolean)
  const siguientes = nodos.filter((n) => n.requiere.includes(nodo.id))

  const guardar = async (cambio) => {
    setOcupado(true)
    setError(null)
    try { await onGuardar({ ...nodo, ...cambio }) } catch (e) { setError(e.message) }
    setOcupado(false)
  }
  const cambiaRecurso = (i, patch) => {
    const r = nodo.recursos[i]
    let n = { ...r, ...patch }
    if ('estado' in patch) {
      if (patch.estado === 'hecho' && r.total > 0) n.hecho = r.total
      if (patch.estado === 'planeado') n.hecho = 0
    }
    if ('hecho' in patch) {
      n.hecho = limita(patch.hecho, 0, r.total)
      n.estado = r.total > 0 && n.hecho >= r.total ? 'hecho' : n.hecho > 0 ? 'curso' : r.estado === 'hecho' ? 'curso' : r.estado
    }
    guardar({ recursos: nodo.recursos.map((x, j) => (j === i ? n : x)) })
  }

  return (
    <div className="hb-det" aria-busy={ocupado}>
      <header className="hb-det__cab">
        <span className="hb-det__rama"><span className="hb-det__jp" aria-hidden="true">{rama?.jp}</span>{rama?.label}</span>
        <h2 className="hb-det__nombre">{nodo.nombre}</h2>
        <div className="hb-det__estado">
          <span className={`hb-etiqueta hb-etiqueta--${info.estado}`}>{NOMBRE_ESTADO[info.estado]}</span>
          <span className="hb-det__pct">{info.pct}<span className="hb-det__signo">%</span></span>
        </div>
      </header>

      {(previos.length > 0 || siguientes.length > 0) && (
        <section className="hb-bloque">
          {previos.length > 0 && (
            <>
              <h3 className="hb-bloque__titulo">Requiere</h3>
              <ul className="hb-lista">{previos.map((n) => <li key={n.id}><Mini nodo={n} info={estados.get(n.id)} onElegir={onElegir} /></li>)}</ul>
            </>
          )}
          {siguientes.length > 0 && (
            <>
              <h3 className="hb-bloque__titulo">Desbloquea</h3>
              <ul className="hb-lista">{siguientes.map((n) => <li key={n.id}><Mini nodo={n} info={estados.get(n.id)} onElegir={onElegir} /></li>)}</ul>
            </>
          )}
        </section>
      )}

      <section className="hb-bloque">
        <h3 className="hb-bloque__titulo">Cómo la aprendo</h3>
        {nodo.recursos.length === 0 && <p className="hb-vacio">Sin recursos todavía. Con "Editar" añade un curso, un libro o una práctica.</p>}
        <ul className="hb-recursos">{nodo.recursos.map((r, i) => <Recurso key={i} r={r} onCambia={(p) => cambiaRecurso(i, p)} />)}</ul>
      </section>

      {nodo.nota && <p className="hb-nota">{nodo.nota}</p>}
      {error && <p className="hb-error" role="alert">{error}</p>}

      <div className="hb-det__acciones">
        <button type="button" className="hb-boton hb-boton--sec" onClick={() => onEditar(nodo)}>Editar</button>
        <button type="button" className="hb-boton hb-boton--pri" onClick={() => guardar({ dominada: !nodo.dominada })} disabled={ocupado}>
          {nodo.dominada ? 'Quitar dominada' : 'Marcar dominada'}
        </button>
      </div>
    </div>
  )
}
