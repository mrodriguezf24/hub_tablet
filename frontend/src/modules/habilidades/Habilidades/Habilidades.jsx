import { useRef, useState } from 'react'
import { enviar, useApi } from '../../../core/useApi.js'
import Dial from './Dial.jsx'
import Editor from './Editor.jsx'
import Panel from './Panel.jsx'
import { derivar, media } from './arbol.js'
import './Habilidades.css'

/** Página Habilidades: tu árbol de cursos, lecturas y prácticas, en un dial por ramas. */
export default function Habilidades() {
  const api = useApi('/api/habilidades/arbol', 60000)
  const dial = useRef(null)
  const [sel, setSel] = useState(null)
  const [rama, setRama] = useState(null) // rama enfocada (null = todo)
  const [editor, setEditor] = useState(null) // null | { inicial?: nodo }

  const nodos = api.data?.nodos ?? []
  const ramas = api.data?.ramas ?? []
  const estados = derivar(nodos)
  const nodo = nodos.find((n) => n.id === sel)
  const enCurso = nodos.filter((n) => estados.get(n.id)?.estado === 'curso').length
  const dominadas = nodos.filter((n) => estados.get(n.id)?.estado === 'dominada').length

  const enfocar = (id) => { setRama(id); dial.current?.enfocar(id) }
  const elegirRama = (id) => (id === rama ? enfocar(null) : enfocar(id))
  const guardarNodo = async (n) => {
    await enviar(n.id ? '/api/habilidades/nodos/editar' : '/api/habilidades/nodos', n)
    api.recargar()
  }
  const guardarEditor = async (n) => {
    await guardarNodo(n)
    setEditor(null)
  }
  const borrar = async () => {
    await enviar('/api/habilidades/nodos/borrar', { id: editor.inicial.id })
    setSel(null)
    api.recargar()
    setEditor(null)
  }

  return (
    <main className="hb">
      <div className="hb__barra">
        <div className="hb__ramas" role="radiogroup" aria-label="Rama del árbol">
          <button type="button" role="radio" aria-checked={rama === null} className="hb__rama" onClick={() => enfocar(null)}>Todo</button>
          {ramas.map((r) => (
            <button key={r.id} type="button" role="radio" aria-checked={rama === r.id} className="hb__rama" onClick={() => elegirRama(r.id)}>
              {r.label}
              <span className="hb__n">{media(nodos.filter((n) => n.rama === r.id), estados)}%</span>
            </button>
          ))}
        </div>
        <span className="hb__resumen" aria-live="polite">{enCurso} en curso · {dominadas} dominadas</span>
        <button type="button" className="hb__nueva" onClick={() => setEditor({})}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>
          Nueva habilidad
        </button>
      </div>

      {api.error && !api.data && <p className="hb__aviso hb__aviso--error" role="alert">{api.error}</p>}
      {api.data?.ejemplo && <p className="hb__aviso" role="status">Es un árbol de ejemplo. Edítalo o añade lo tuyo: el primer cambio lo guarda como tuyo.</p>}

      <div className="hb__cuerpo">
        <div className="hb__lienzo">
          {!api.data && !api.error && <p className="hb__cargando">Cargando…</p>}
          {api.data && <Dial ref={dial} nodos={nodos} ramas={ramas} estados={estados} seleccionado={sel} onSeleccionar={setSel} onRama={(id) => (id ? enfocar(id) : setRama(null))} />}
        </div>
        <aside className="hb__panel" aria-label="Detalle">
          {api.data && (
            <Panel
              key={sel ?? 'resumen'}
              nodo={nodo}
              info={nodo && estados.get(nodo.id)}
              nodos={nodos}
              estados={estados}
              ramas={ramas}
              onElegir={setSel}
              onGuardar={guardarNodo}
              onEditar={(n) => setEditor({ inicial: n })}
            />
          )}
        </aside>
      </div>

      {editor && (
        <Editor inicial={editor.inicial} nodos={nodos} ramas={ramas} ramaInicial={rama} onGuardar={guardarEditor} onBorrar={borrar} onCerrar={() => setEditor(null)} />
      )}
    </main>
  )
}
