import { useEffect, useState } from 'react'
import { useApi } from '../../../core/useApi.js'
import { useGuardado } from '../../../core/useGuardado.js'
import { cuando, cuandoLargo } from '../tiempo.js'
import './Correo.css'

const MODOS = [{ id: 'no', label: 'Importantes' }, { id: 'si', label: 'Todo' }]

function Estrella({ llena }) {
  return (
    <svg className="cr__estrella" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" fill={llena ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9 6.8 19.7l1-5.9L3.5 9.7l5.9-.8L12 3.5z" />
    </svg>
  )
}

/**
 * Cuerpo de un correo en texto plano. Se pide cada vez que se abre y solo vive en esta pantalla:
 * no se guarda en el navegador ni en el servidor.
 */
function useMensaje(correo) {
  const [estado, setEstado] = useState({ cargando: false, cuerpo: null, error: null })
  const cuenta = correo?.cuenta
  const id = correo?.id
  useEffect(() => {
    if (!cuenta) return
    const ctl = new AbortController()
    setEstado({ cargando: true, cuerpo: null, error: null })
    fetch(`/api/correo/mensaje?cuenta=${encodeURIComponent(cuenta)}&id=${encodeURIComponent(id)}`, { signal: ctl.signal })
      .then(async (r) => {
        if (r.ok) return r.json()
        let mensaje = 'No se pudo abrir el correo.'
        try { mensaje = (await r.json()).detail || mensaje } catch {}
        throw new Error(mensaje)
      })
      .then((d) => setEstado({ cargando: false, cuerpo: d.cuerpo ?? '', error: null }))
      .catch((e) => { if (e.name !== 'AbortError') setEstado({ cargando: false, cuerpo: null, error: e.message === 'Failed to fetch' ? 'No hay conexión con el hub.' : e.message }) })
    return () => ctl.abort()
  }, [cuenta, id])
  return estado
}

function Fila({ c, ahora, abierto, conCuenta, onAbrir, nombreCuenta }) {
  return (
    <li>
      <button
        type="button"
        className={'cr__item' + (c.no_leido ? ' is-sin-leer' : '') + (abierto ? ' is-abierto' : '')}
        aria-current={abierto ? 'true' : undefined}
        onClick={onAbrir}
      >
        <span className="cr__marca" aria-hidden="true" />
        <span className="cr__item-cuerpo">
          <span className="cr__fila1">
            <span className="cr__de">{c.remitente}</span>
            <span className="cr__meta">
              {conCuenta && <span className="cr__cuenta">{nombreCuenta}</span>}
              {c.destacado && <Estrella llena />}
              <span className="cr__hora">{cuando(c.fecha, ahora)}</span>
            </span>
          </span>
          <span className="cr__asunto">{c.asunto}</span>
          {c.fragmento && <span className="cr__frag">{c.fragmento}</span>}
        </span>
        <span className="cr__sr">{c.no_leido ? 'Sin leer. ' : ''}{c.destacado ? 'Destacado. ' : ''}</span>
      </button>
    </li>
  )
}

function Lector({ correo, nombreCuenta, onVolver }) {
  const m = useMensaje(correo)

  if (!correo) {
    return (
      <section className="cr__lector cr__lector--vacio" aria-label="Correo abierto">
        <svg viewBox="0 0 48 48" width="3rem" height="3rem" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="6" y="11" width="36" height="26" rx="2" />
          <path d="M6 14l18 13 18-13" />
        </svg>
        <p>Elige un correo de la lista para leerlo aquí.</p>
      </section>
    )
  }

  return (
    <section className="cr__lector" aria-label="Correo abierto" data-sin-deslizar="">
      <header className="cr__cab">
        <button type="button" className="cr__volver" onClick={onVolver}>Volver</button>
        <h2 className="cr__titulo">{correo.asunto}</h2>
        <p className="cr__remite">
          <span className="cr__remite-nombre">{correo.remitente}</span>
          {correo.remitente_email && correo.remitente_email !== correo.remitente && <span> · {correo.remitente_email}</span>}
        </p>
        <p className="cr__remite">
          {cuandoLargo(correo.fecha)} · {nombreCuenta}
          {correo.no_leido && <span className="cr__etiqueta">Sin leer</span>}
          {correo.destacado && <span className="cr__etiqueta"><Estrella llena /> Destacado</span>}
        </p>
        {correo.enlace && (
          <a className="cr__abrir" href={correo.enlace} target="_blank" rel="noopener noreferrer">
            Abrir en {correo.enlace.includes('google') ? 'Gmail' : 'Outlook'}
          </a>
        )}
      </header>

      <div className="cr__scroll" tabIndex={0} aria-label="Texto del correo">
        {m.cargando && <p className="cr__estado">Abriendo el correo…</p>}
        {m.error && <p className="cr__estado cr__estado--error" role="alert">{m.error}</p>}
        {m.cuerpo !== null && (
          <div className="cr__texto" key={correo.id}>
            {m.cuerpo || <span className="cr__estado">Este correo no tiene texto (puede ser solo una imagen o un adjunto).</span>}
          </div>
        )}
      </div>

      <p className="cr__nota">Solo lectura: abrir un correo aquí no lo marca como leído.</p>
    </section>
  )
}

/** Página Correo: bandeja de entrada de todas tus cuentas, solo lectura. */
export default function Correo({ ahora }) {
  const [modo, setModo] = useGuardado('hub.correo.todo', 'no', ['no', 'si'])
  const [filtro, setFiltro] = useState('todas')
  const [abierto, setAbierto] = useState(null) // el correo entero: sigue abierto aunque la lista se refresque sin él
  const [leyendo, setLeyendo] = useState(false) // solo se usa con la tablet en vertical (una columna)
  const api = useApi('/api/correo/correos' + (modo === 'si' ? '?todo=true' : ''), 60000)

  const cuentas = api.data?.cuentas ?? []
  const nombres = Object.fromEntries(cuentas.map((c) => [c.id, c.nombre]))
  const filtroValido = filtro === 'todas' || cuentas.some((c) => c.id === filtro) ? filtro : 'todas'
  const lista = (api.data?.correos ?? []).filter((c) => filtroValido === 'todas' || c.cuenta === filtroValido)
  const sinLeerTotal = cuentas.reduce((n, c) => n + c.sin_leer, 0)
  const hayMas = cuentas.some((c) => c.truncado) // alguna cuenta llegó al máximo: el total real puede ser mayor
  const errores = cuentas.filter((c) => !c.ok)

  const abrir = (c) => { setAbierto(c); setLeyendo(true) }

  return (
    <main className={'cr' + (leyendo ? ' cr--leyendo' : '')}>
      <div className="cr__barra">
        <div className="cr__chips" role="radiogroup" aria-label="Cuenta">
          <button type="button" role="radio" aria-checked={filtroValido === 'todas'} className="cr__chip" onClick={() => setFiltro('todas')}>
            Todas{sinLeerTotal > 0 && <span className="cr__n">{sinLeerTotal}{hayMas ? '+' : ''}</span>}
          </button>
          {cuentas.map((c) => (
            <button key={c.id} type="button" role="radio" aria-checked={filtroValido === c.id} className="cr__chip" onClick={() => setFiltro(c.id)}>
              {c.nombre}{c.ok && c.sin_leer > 0 && <span className="cr__n">{c.sin_leer}{c.truncado ? '+' : ''}</span>}
            </button>
          ))}
        </div>
        <div className="cr__derecha">
          {api.data?.demo && <span className="cr__demo">Correos de ejemplo</span>}
          <div className="cr__modos" role="radiogroup" aria-label="Qué correos mostrar">
            {MODOS.map((m) => (
              <button key={m.id} type="button" role="radio" aria-checked={modo === m.id} className={'cr__modo' + (modo === m.id ? ' is-on' : '')} onClick={() => setModo(m.id)}>
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="cr__cuerpo">
        <section className="cr__lista" aria-label="Bandeja de entrada">
          {errores.map((c) => (
            <p key={c.id} className="cr__aviso" role="status"><strong>{c.nombre}</strong> {c.error}</p>
          ))}

          {api.error && !api.data && <p className="cr__vacio cr__vacio--error" role="alert">{api.error}</p>}
          {!api.data && !api.error && <p className="cr__vacio">Cargando correos…</p>}
          {api.data && lista.length === 0 && (
            <p className="cr__vacio">
              {errores.length === cuentas.length && cuentas.length > 0
                ? 'No se pudo leer ninguna cuenta.'
                : modo === 'no' ? 'No hay correos importantes. Todo al día.' : 'La bandeja de entrada está vacía.'}
            </p>
          )}

          {lista.length > 0 && (
            <ul className="cr__items">
              {lista.map((c) => (
                <Fila
                  key={c.cuenta + ':' + c.id}
                  c={c}
                  ahora={ahora}
                  abierto={abierto?.id === c.id && abierto?.cuenta === c.cuenta}
                  conCuenta={filtroValido === 'todas' && cuentas.length > 1}
                  nombreCuenta={nombres[c.cuenta] ?? c.cuenta}
                  onAbrir={() => abrir(c)}
                />
              ))}
            </ul>
          )}
        </section>

        <Lector correo={abierto} nombreCuenta={abierto ? nombres[abierto.cuenta] ?? abierto.cuenta : ''} onVolver={() => setLeyendo(false)} />
      </div>
    </main>
  )
}
