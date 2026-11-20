import { useCallback, useEffect, useState } from 'react'
import { enviar, useApi } from '../../../core/useApi.js'
import { useGuardado } from '../../../core/useGuardado.js'
import { cuando } from '../../correo/tiempo.js'
import Postulaciones, { EditorPostulacion } from './Postulaciones.jsx'
import './Radar.css'

/** Abre fuera de la app (la tablet lo manda al navegador) sin darle acceso a esta pestaña. */
const EXTERNO = { target: '_blank', rel: 'noopener noreferrer' }
const SECCIONES = [{ id: 'portales', label: 'Búsquedas' }, { id: 'ofertas', label: 'Ofertas remotas' }, { id: 'noticias', label: 'Noticias' }, { id: 'postulaciones', label: 'Mis postulaciones' }]

function Chips({ etiqueta, opciones, valor, onElegir }) {
  return (
    <div className="rd__chips" role="radiogroup" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={valor === o.id} className="rd__chip" onClick={() => onElegir(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Estado de una lista: cargando, error, fuentes caídas o vacía. */
function Avisos({ api, vacio, hayItems }) {
  const caidas = (api.data?.fuentes ?? []).filter((f) => !f.ok)
  return (
    <>
      {caidas.length > 0 && (
        <p className="rd__aviso" role="status">
          Sin respuesta de {caidas.map((f) => f.nombre).join(', ')}. Se muestra lo demás.
        </p>
      )}
      {api.error && !api.data && <p className="rd__vacio rd__vacio--error" role="alert">{api.error}</p>}
      {!api.data && !api.error && <p className="rd__vacio">Cargando…</p>}
      {api.data && !hayItems && <p className="rd__vacio">{vacio}</p>}
    </>
  )
}

/** Copia al portapapeles con el toque (la app no usa HTTPS, así que navigator.clipboard no está disponible). */
function copiar(texto) {
  const t = document.createElement('textarea')
  t.value = texto
  t.setAttribute('readonly', '')
  t.style.cssText = 'position:fixed;top:0;left:0;opacity:0'
  document.body.appendChild(t)
  t.select()
  try { document.execCommand('copy') } catch { /* sin permiso: el usuario lo escribe */ }
  t.remove()
}

const DIAS = [{ id: '1', label: 'Últimas 24 h' }, { id: '3', label: '3 días' }, { id: '7', label: '7 días' }]

/** Tus búsquedas fijas: cada una abre LinkedIn, Indeed, OCC o Computrabajo ya filtrada. */
function Busquedas({ onPortales }) {
  const [dias, setDias] = useGuardado('hub.radar.busquedas.dias', '1', DIAS.map((d) => d.id))
  const [grupo, setGrupo] = useGuardado('hub.radar.busquedas.grupo', '')
  const api = useApi(`/api/radar/busquedas?dias=${dias}`, 3600000)
  const grupos = api.data?.grupos ?? []
  const actual = grupos.find((g) => g.id === grupo) ?? grupos[0]
  const portales = api.data?.portales
  useEffect(() => { if (portales) onPortales(portales) }, [portales, onPortales])

  return (
    <>
      <div className="rd__filtros">
        <Chips etiqueta="Perfil" opciones={grupos.map((g) => ({ id: g.id, label: g.label }))} valor={actual?.id} onElegir={setGrupo} />
        <Chips etiqueta="Antigüedad de las ofertas" opciones={DIAS} valor={dias} onElegir={setDias} />
      </div>
      <div className="rd__scroll">
        {api.error && !api.data && <p className="rd__vacio rd__vacio--error" role="alert">{api.error}</p>}
        {!api.data && !api.error && <p className="rd__vacio">Cargando…</p>}
        {api.data && grupos.length === 0 && <p className="rd__vacio">No hay búsquedas. Añádelas en <code>modules/radar/config.yaml</code>, bajo <code>search</code>.</p>}
        {actual && (
          <ul className="rd__busquedas">
            {actual.busquedas.map((b) => (
              <li key={b.texto} className="rd__bus">
                <span className="rd__bus-texto">{b.texto}</span>
                <span className="rd__bus-portales">
                  {b.enlaces.map((e) => (
                    <a
                      key={e.portal}
                      className="rd__portal"
                      href={e.enlace}
                      {...EXTERNO}
                      onClick={e.portal === 'OCC' ? () => copiar(b.texto) : undefined}
                      aria-label={e.portal === 'OCC' ? `${b.texto} en OCC (copia el puesto para pegarlo en el buscador)` : `${b.texto} en ${e.portal}`}
                    >
                      {e.portal}
                      {e.portal === 'OCC' && (
                        <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
                      )}
                    </a>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        )}
        {api.data && <p className="rd__nota">Se abren en el navegador, filtradas a {api.data.lugar}. LinkedIn, Indeed y OCC aplican la antigüedad y ordenan por fecha; en Computrabajo el filtro de fecha no está garantizado. Al tocar OCC se copia el puesto: si en la tablet te deja el buscador vacío, pégalo ahí. Se editan en <code>modules/radar/config.yaml</code>.</p>}
      </div>
    </>
  )
}

function Ofertas({ api, ahora, aplicadas, onAplicar }) {
  const [tema, setTema] = useGuardado('hub.radar.empleo.tema', 'todo')
  const [abiertas, setAbiertas] = useGuardado('hub.radar.empleo.abiertas', 'si', ['si', 'no'])
  const solo = abiertas === 'si'

  const temas = [{ id: 'todo', label: 'Todo' }, ...(api.data?.temas ?? [])]
  const temaValido = temas.some((t) => t.id === tema) ? tema : 'todo'
  const lista = (api.data?.items ?? []).filter((o) => (temaValido === 'todo' || o.tema === temaValido) && (!solo || o.abierta))

  return (
    <>
      <div className="rd__filtros">
        <Chips etiqueta="Tema de las ofertas" opciones={temas} valor={temaValido} onElegir={setTema} />
        <button type="button" role="switch" aria-checked={solo} className="rd__interruptor" onClick={() => setAbiertas(solo ? 'no' : 'si')}>
          <span className="rd__caja" aria-hidden="true" />
          Abiertas a México
        </button>
      </div>

      <div className="rd__scroll">
        <Avisos api={api} hayItems={lista.length > 0} vacio={solo ? 'No hay ofertas abiertas a México con este tema. Prueba a desactivar el filtro.' : 'No hay ofertas con este tema.'} />
        {lista.length > 0 && (
          <ul className="rd__items">
            {lista.map((o) => (
              <li key={o.enlace} className="rd__fila">
                <a className="rd__item" href={o.enlace} {...EXTERNO}>
                  <span className="rd__item-titulo">{o.titulo}</span>
                  <span className="rd__item-meta">
                    <span>{[o.empresa, o.ubicacion].filter(Boolean).join(' · ')}</span>
                    <span className="rd__item-fuente">{o.fuente} · {cuando(o.fecha, ahora)}</span>
                  </span>
                </a>
                {aplicadas.has(o.enlace)
                  ? <span className="rd__hecha">Aplicada</span>
                  : <button type="button" className="rd__aplicar" onClick={() => onAplicar(o)} aria-label={`Apunté que apliqué a ${o.titulo}`}>Apliqué</button>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}

function Noticias({ api, ahora }) {
  const [tema, setTema] = useGuardado('hub.radar.noticias.tema', 'todo')

  const temas = [{ id: 'todo', label: 'Todo' }, ...(api.data?.temas ?? [])]
  const temaValido = temas.some((t) => t.id === tema) ? tema : 'todo'
  const lista = (api.data?.items ?? []).filter((n) => temaValido === 'todo' || n.tema === temaValido)

  return (
    <>
      <div className="rd__filtros">
        <Chips etiqueta="Tema de las noticias" opciones={temas} valor={temaValido} onElegir={setTema} />
        {api.data?.demo && <span className="rd__demo">Datos de ejemplo</span>}
      </div>

      <div className="rd__scroll">
        <Avisos api={api} hayItems={lista.length > 0} vacio="No hay noticias con este tema." />
        {lista.length > 0 && (
          <ul className="rd__items">
            {lista.map((n) => (
              <li key={n.enlace}>
                <a className="rd__item" href={n.enlace} {...EXTERNO}>
                  <span className="rd__item-titulo">{n.titulo}</span>
                  {n.resumen && <span className="rd__item-resumen">{n.resumen}</span>}
                  <span className="rd__item-meta">
                    <span className="rd__item-fuente">{n.fuente}{n.idioma === 'en' ? ' · EN' : ''} · {cuando(n.fecha, ahora)}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}

/** Página Radar: portales de empleo, ofertas remotas, noticias y el control de tus postulaciones. */
export default function Radar({ ahora }) {
  const [seccion, setSeccion] = useGuardado('hub.radar.seccion', 'portales', SECCIONES.map((s) => s.id))
  // Todo se pide al entrar: cambiar de sección es instantáneo y los números de los botones ya están
  const [portalesBusq, setPortalesBusq] = useState(['LinkedIn', 'Indeed', 'OCC', 'Computrabajo'])
  const alPortales = useCallback((l) => setPortalesBusq(l), [])
  const empleos = useApi('/api/radar/empleos', 1800000)
  const noticias = useApi('/api/radar/noticias', 900000)
  const postulaciones = useApi('/api/radar/postulaciones', 60000)
  const [editor, setEditor] = useState(null) // null | { inicial?: postulación o datos de una oferta }

  const lista = postulaciones.data?.postulaciones ?? []
  const aplicadas = new Set(lista.map((p) => p.enlace).filter(Boolean))
  const nombresPortal = [...new Set([...portalesBusq, 'Remotive', 'RemoteOK', 'We Work Remotely', 'Otro'])]
  const cuenta = { ofertas: empleos.data?.items?.length, noticias: noticias.data?.items?.length, postulaciones: lista.length }

  const guardar = async (datos) => {
    const id = editor?.inicial?.id
    await enviar(id ? '/api/radar/postulaciones/editar' : '/api/radar/postulaciones', id ? { ...datos, id } : datos)
    postulaciones.recargar()
    setEditor(null)
  }
  const borrar = async () => {
    await enviar('/api/radar/postulaciones/borrar', { id: editor.inicial.id })
    postulaciones.recargar()
    setEditor(null)
  }
  // Desde una oferta remota: el formulario ya viene relleno
  const aplicarA = (o) => setEditor({ inicial: { puesto: o.titulo, empresa: o.empresa, portal: o.fuente, enlace: o.enlace } })

  return (
    <main className="rd">
      <div className="rd__secciones" role="tablist" aria-label="Sección de Radar">
        {SECCIONES.map((s) => (
          <button
            key={s.id}
            id={`rd-tab-${s.id}`}
            type="button"
            role="tab"
            aria-selected={seccion === s.id}
            aria-controls="rd-panel"
            className={'rd__seccion' + (seccion === s.id ? ' is-on' : '')}
            onClick={() => setSeccion(s.id)}
          >
            {s.label}
            {cuenta[s.id] > 0 && <span className="rd__n">{cuenta[s.id]}</span>}
          </button>
        ))}
      </div>

      <section id="rd-panel" className="rd__panel" role="tabpanel" aria-labelledby={`rd-tab-${seccion}`} key={seccion}>
        {seccion === 'portales' && <Busquedas onPortales={alPortales} />}
        {seccion === 'ofertas' && <Ofertas api={empleos} ahora={ahora} aplicadas={aplicadas} onAplicar={aplicarA} />}
        {seccion === 'noticias' && <Noticias api={noticias} ahora={ahora} />}
        {seccion === 'postulaciones' && <Postulaciones api={postulaciones} ahora={ahora} onNueva={(estado) => setEditor({ inicial: { estado } })} onEditar={(p) => setEditor({ inicial: p })} />}
      </section>

      {editor && (
        <EditorPostulacion inicial={editor.inicial} ahora={ahora} portales={nombresPortal} onGuardar={guardar} onBorrar={borrar} onCerrar={() => setEditor(null)} />
      )}
    </main>
  )
}
