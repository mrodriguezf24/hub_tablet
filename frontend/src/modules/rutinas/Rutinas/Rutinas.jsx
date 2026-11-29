import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { enviar, useApi } from '../../../core/useApi.js'
import { useMovimientoReducido } from '../../../core/useMovimientoReducido.js'
import { ordenar, resumen } from '../progreso.js'
import { PLANTILLAS } from '../plantillas.js'
import Widget from './Widget.jsx'
import Editor from './Editor.jsx'
import { sonar } from '../../../core/sonidos.js'
import './Rutinas.css'

const RUTA = '/api/rutinas/rutinas'
const NIVELES_RESUMEN = [
  { clave: 'vencidas', nivel: 3, uno: 'vencida', varios: 'vencidas' },
  { clave: 'urgente', nivel: 2, uno: 'urgente', varios: 'urgentes' },
  { clave: 'aviso', nivel: 1, uno: 'en aviso', varios: 'en aviso' },
  { clave: 'reposo', nivel: 0, uno: 'al día', varios: 'al día' },
]

/** Cuando un widget cambia de sitio (otro orden), se desliza hasta el nuevo en vez de saltar. */
function useDeslizarAlReordenar(ref, reducido) {
  const previas = useRef(new Map())
  useLayoutEffect(() => {
    const lista = ref.current
    if (!lista) return
    const ahora = new Map()
    lista.querySelectorAll(':scope > li[data-id]').forEach((li) => {
      const pos = { x: li.offsetLeft, y: li.offsetTop }
      ahora.set(li.dataset.id, pos)
      const antes = previas.current.get(li.dataset.id)
      if (!reducido && antes && (antes.x !== pos.x || antes.y !== pos.y)) {
        li.animate(
          [{ transform: `translate(${antes.x - pos.x}px, ${antes.y - pos.y}px)` }, { transform: 'none' }],
          { duration: 360, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
        )
      }
    })
    previas.current = ahora
  })
}

function IconoMas() {
  return (
    <svg viewBox="0 0 24 24" width="1.25rem" height="1.25rem" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

/** Página Rutinas: tareas que se repiten (ropa, secadora, mantenimientos…), cada una con su barra de ciclo. */
export default function Rutinas({ ahora }) {
  const reducido = useMovimientoReducido()
  const api = useApi(RUTA, 60000)
  const [local, setLocal] = useState(null) // la respuesta de la última acción manda hasta que llega el dato fresco del servidor
  useEffect(() => { setLocal(null) }, [api.actualizado])
  const datos = local ?? api.data
  const rutinas = datos?.rutinas ?? null
  const horaDefecto = datos?.config?.hora_defecto ?? '09:00'

  const [editor, setEditor] = useState(null) // null | { id } | { nueva: true }
  const [aviso, setAviso] = useState(null) // { texto, deshacer?: id, k }
  const [fallo, setFallo] = useState(null)
  const temporizador = useRef(0)
  const congelar = useRef(0)
  const lista = useRef(null)
  useDeslizarAlReordenar(lista, reducido)
  useEffect(() => () => { clearTimeout(temporizador.current); clearTimeout(congelar.current) }, [])

  const mostrar = useCallback((a, ms) => {
    clearTimeout(temporizador.current)
    setAviso({ ...a, k: Date.now() })
    temporizador.current = setTimeout(() => setAviso(null), ms)
  }, [])

  const llamar = async (sufijo, cuerpo) => {
    const r = await enviar(RUTA + sufijo, cuerpo)
    setLocal(r)
    setFallo(null)
    return r
  }
  // Acciones de los widgets: si fallan, el aviso explica por qué y se vuelven a pedir los datos
  const protegida = (f) => async (...args) => {
    try { return await f(...args) } catch (e) { setFallo(e.message); api.recargar() }
  }

  // Tras marcar una como hecha, el orden se mantiene un momento: así la animación de vaciado se ve en su sitio
  const [congelado, setCongelado] = useState(false)
  const ordenPrevio = useRef([])

  const hecha = protegida(async (r) => {
    setCongelado(true)
    clearTimeout(congelar.current)
    congelar.current = setTimeout(() => setCongelado(false), 1500)
    await llamar('/hecha', { id: r.id })
    sonar('ui-hecho')
    mostrar({ texto: `«${r.nombre}» marcada como hecha`, deshacer: r.id }, 8000)
  })
  const deshacer = protegida(async (id) => { await llamar('/deshacer', { id }); setAviso(null) })
  const uso = protegida((r, delta) => llamar('/uso', { id: r.id, delta }))
  const pista = () => mostrar({ texto: 'Mantén el dedo sobre un widget para marcarla como hecha.' }, 2800)
  const crearDesde = protegida(async (p) => {
    await llamar('', { nombre: p.nombre, regla: p.regla, hora: horaDefecto })
    mostrar({ texto: `«${p.nombre}» añadida` }, 2500)
  })

  // Acciones del editor: los errores vuelven al diálogo, que los muestra
  const guardar = async (d) => {
    if (editor?.id) await llamar('/editar', { id: editor.id, ...d })
    else await llamar('', d)
    setEditor(null)
  }
  const borrar = async () => { await llamar('/borrar', { id: editor.id }); setEditor(null) }

  const ordenadas = rutinas ? ordenar(rutinas, ahora) : []
  useEffect(() => { if (!congelado) ordenPrevio.current = ordenadas.map((x) => x.r.id) })
  let visibles = ordenadas
  if (congelado) {
    const pos = new Map(ordenPrevio.current.map((id, i) => [id, i]))
    visibles = [...ordenadas].sort((a, b) => (pos.get(a.r.id) ?? 1e9) - (pos.get(b.r.id) ?? 1e9))
  }

  const res = rutinas ? resumen(rutinas, ahora) : null
  const enEdicion = editor?.id ? ordenadas.find((x) => x.r.id === editor.id) : null
  // Si la rutina que se estaba editando desapareció (otro dispositivo), el diálogo se cierra
  useEffect(() => { if (editor?.id && rutinas && !enEdicion) setEditor(null) }, [editor, rutinas, enEdicion])

  return (
    <main className="ru">
      <div className="ru__barra">
        {res && res.total > 0 ? (
          <ul className="ru__resumen" aria-label="Resumen de rutinas">
            {NIVELES_RESUMEN.filter((n) => res[n.clave] > 0).map((n) => (
              <li key={n.clave} className={`nv-${n.nivel}`}>
                <span className="ru__sq" aria-hidden="true" />
                {res[n.clave]} {res[n.clave] === 1 ? n.uno : n.varios}
              </li>
            ))}
          </ul>
        ) : <span />}
        <button type="button" className="ru__nueva" onClick={() => setEditor({ nueva: true })}><IconoMas /> Nueva rutina</button>
      </div>

      {fallo && (
        <p className="ru__fallo" role="alert">
          {fallo} <button type="button" className="ru__enlace" onClick={() => setFallo(null)}>Cerrar</button>
        </p>
      )}

      {!rutinas && !api.error && <p className="ru__estado">Cargando rutinas…</p>}
      {!rutinas && api.error && <p className="ru__estado ru__estado--error" role="alert">{api.error}</p>}

      {rutinas && rutinas.length === 0 && (
        <section className="ru__vacio" aria-label="Sin rutinas">
          <h2 className="ru__vacio-titulo">Aún no tienes rutinas</h2>
          <p className="ru__vacio-txt">Añade las tareas que se repiten (la ropa, la secadora, los mantenimientos) y verás cuánto falta para la próxima vez. Empieza con una de estas:</p>
          <div className="ru__plantillas">
            {PLANTILLAS.map((p) => (
              <button key={p.nombre} type="button" className="ru__plantilla" onClick={() => crearDesde(p)}>{p.nombre}</button>
            ))}
          </div>
        </section>
      )}

      {rutinas && rutinas.length > 0 && (
        <ul className="ru__lista" ref={lista}>
          {visibles.map(({ r, e }) => (
            <Widget
              key={r.id}
              rutina={r}
              estado={e}
              ahora={ahora}
              onHecha={() => hecha(r)}
              onUso={(d) => uso(r, d)}
              onEditar={() => setEditor({ id: r.id })}
              onPista={pista}
            />
          ))}
        </ul>
      )}

      {aviso && (
        <div className="ru__aviso" role="status" key={aviso.k}>
          <span>{aviso.texto}</span>
          {aviso.deshacer && <button type="button" className="ru__aviso-btn" onClick={() => deshacer(aviso.deshacer)}>Deshacer</button>}
        </div>
      )}

      {editor && (editor.nueva || enEdicion) && (
        <Editor
          key={editor.id ?? 'nueva'}
          rutina={enEdicion?.r}
          estado={enEdicion?.e}
          ahora={ahora}
          horaDefecto={horaDefecto}
          onGuardar={guardar}
          onBorrar={borrar}
          onHecha={async () => { await hecha(enEdicion.r); setEditor(null) }}
          onDeshacer={() => deshacer(editor.id)}
          onCerrar={() => setEditor(null)}
        />
      )}
    </main>
  )
}
