import { useCallback, useEffect, useRef, useState } from 'react'
import { abrirSesion, ErrorApi, hayToken, llamar, olvidarSesion, tocar, vigente } from '../api.js'
import { mesDe, moverMes, nombreMes } from '../calculos.js'
import Pin from './Pin.jsx'
import { Fijos, Metas, Movimientos, Presupuestos, Resumen } from './Secciones.jsx'
import { EditorAjustes, EditorAporte, EditorFijo, EditorMeta, EditorMovimiento, EditorPresupuesto } from './Editores.jsx'
import './Finanzas.css'

function Icono({ nombre }) {
  const trazos = {
    mas: <path d="M12 5v14M5 12h14" />,
    izq: <path d="M15 5l-7 7 7 7" />,
    der: <path d="M9 5l7 7-7 7" />,
    candado: <><rect x="5" y="11" width="14" height="9" rx="1.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
    ajustes: <path d="M4 7h9M17 7h3M4 17h3M11 17h9M13 4v6M7 14v6" />,
  }
  return (
    <svg viewBox="0 0 24 24" width="1.25rem" height="1.25rem" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {trazos[nombre]}
    </svg>
  )
}

/**
 * Página Finanzas (pesos mexicanos). Está protegida por un PIN que comprueba el backend: sin sesión no hay datos.
 * La sesión se renueva con cada toque y, tras unos minutos sin tocar, la página se bloquea y se olvida de lo que mostraba.
 */
export default function Finanzas() {
  const [fase, setFase] = useState('cargando') // cargando | crear | entrar | abierto | error
  const [info, setInfo] = useState({ pin: true, espera_s: 0, bloqueo_min: 2 })
  const [mes, setMes] = useState(null)
  const [datos, setDatos] = useState(null)
  const [editor, setEditor] = useState(null)
  const [aviso, setAviso] = useState(null)
  const [fallo, setFallo] = useState(null)
  const [montando, setMontando] = useState(false) // las barras se encienden en cascada al abrir, una sola vez
  const temporizadores = useRef({ aviso: 0, montar: 0 })
  const infoRef = useRef(info)
  infoRef.current = info

  useEffect(() => () => { clearTimeout(temporizadores.current.aviso); clearTimeout(temporizadores.current.montar) }, [])

  const bloquear = useCallback(() => {
    if (hayToken()) llamar('/salir', { metodo: 'POST' }).catch(() => {}) // se pide con la sesión aún puesta
    olvidarSesion()
    setDatos(null)
    setEditor(null)
    setAviso(null)
    setFase('entrar')
  }, [])

  const cargar = useCallback(async (m) => {
    try {
      const d = await llamar(`/resumen${m ? `?mes=${m}` : ''}`)
      setDatos(d)
      setMes(d.mes)
      setFallo(null)
      return d
    } catch (e) {
      if (e instanceof ErrorApi && e.estado === 401) bloquear()
      else setFallo(e.message)
      return null
    }
  }, [bloquear])

  const abrir = useCallback(() => {
    setFase('abierto')
    setMontando(true)
    clearTimeout(temporizadores.current.montar)
    temporizadores.current.montar = setTimeout(() => setMontando(false), 1500)
  }, [])

  // Al entrar en la página: ¿hay PIN?, ¿sigue vigente una sesión de hace un momento?
  useEffect(() => {
    let vivo = true
    ;(async () => {
      try {
        const e = await llamar('/estado', { auth: false })
        if (!vivo) return
        setInfo(e)
        if (!e.pin) { setFase('crear'); return }
        if (vigente(e.bloqueo_min)) {
          const d = await cargar()
          if (vivo && d) { abrir(); return }
        }
        if (vivo) setFase('entrar')
      } catch (e) {
        if (!vivo) return
        setFallo(e.message)
        setFase('error')
      }
    })()
    return () => { vivo = false }
  }, [cargar, abrir])

  const alListo = useCallback(async (token) => {
    abrirSesion(token)
    const d = await cargar()
    if (d) abrir()
  }, [cargar, abrir])

  // Bloqueo por inactividad: cada toque renueva el reloj; si pasa el tiempo, se bloquea y se borra lo que había en pantalla
  useEffect(() => {
    if (fase !== 'abierto') return
    const eventos = ['pointerdown', 'keydown', 'touchstart']
    eventos.forEach((n) => window.addEventListener(n, tocar, { passive: true }))
    const id = setInterval(() => { if (!vigente(infoRef.current.bloqueo_min)) bloquear() }, 5000)
    return () => { eventos.forEach((n) => window.removeEventListener(n, tocar)); clearInterval(id) }
  }, [fase, bloquear])

  const mostrar = useCallback((a, ms = 8000) => {
    clearTimeout(temporizadores.current.aviso)
    setAviso({ ...a, k: Date.now() })
    temporizadores.current.aviso = setTimeout(() => setAviso(null), ms)
  }, [])

  /** POST + volver a pedir los datos. Si la sesión caducó, bloquea; el resto de errores los muestra quien llama. */
  const mutar = useCallback(async (ruta, cuerpo) => {
    try {
      const r = await llamar(ruta, { metodo: 'POST', cuerpo })
      await cargar(mes)
      return r
    } catch (e) {
      if (e instanceof ErrorApi && e.estado === 401) bloquear()
      throw e
    }
  }, [cargar, mes, bloquear])

  // Acciones sin diálogo (pagar, deshacer): si fallan, un aviso lo explica
  const protegida = (f) => async (...a) => {
    try { return await f(...a) } catch (e) { if (!(e instanceof ErrorApi && e.estado === 401)) setFallo(e.message) }
  }

  const irMes = (delta) => {
    const m = moverMes(mes, delta)
    if (m > mesDe(datos.hoy)) return
    setMes(m)
    cargar(m)
  }

  const pagar = protegida(async (f) => {
    const r = await mutar('/fijos/pagar', { id: f.id })
    mostrar({ texto: `«${f.nombre}» registrado como pagado`, deshacer: protegida(() => mutar('/movimientos/borrar', { id: r.movimiento_id }).then(() => setAviso(null))) })
  })
  const aportar = (g) => setEditor({ tipo: 'aporte', meta: g })

  // --- Fases de la puerta ---
  if (fase === 'cargando') return <main className="fz"><p className="fz__estado">Abriendo Finanzas…</p></main>
  if (fase === 'error') return <main className="fz"><p className="fz__estado fz__estado--error" role="alert">{fallo}</p></main>
  if (fase === 'crear' || fase === 'entrar') {
    return <main className="fz"><Pin modo={fase} espera={info.espera_s} onListo={alListo} /></main>
  }
  if (!datos) return <main className="fz"><p className="fz__estado">Cargando…</p></main>

  const esActual = mes === mesDe(datos.hoy)
  const cerrar = () => setEditor(null)
  const id = (x) => ({ id: x.id })

  return (
    <main className={'fz' + (montando ? ' monta' : '')}>
      <div className="fz__barra">
        <div className="fz__mes" role="group" aria-label="Mes">
          <button type="button" className="fz__nav" onClick={() => irMes(-1)} aria-label="Mes anterior"><Icono nombre="izq" /></button>
          <h1 className="fz__mes-nombre" aria-live="polite">{nombreMes(mes)}</h1>
          <button type="button" className="fz__nav" onClick={() => irMes(1)} disabled={esActual} aria-label="Mes siguiente"><Icono nombre="der" /></button>
        </div>
        <div className="fz__acciones">
          <button type="button" className="fz__pri" onClick={() => setEditor({ tipo: 'movimiento', nuevo: 'gasto' })}><Icono nombre="mas" /> Gasto</button>
          <button type="button" className="fz__sec" onClick={() => setEditor({ tipo: 'movimiento', nuevo: 'ingreso' })}><Icono nombre="mas" /> Ingreso</button>
          <button type="button" className="fz__sec fz__sec--icono" onClick={() => setEditor({ tipo: 'ajustes' })} aria-label="Ajustes de Finanzas"><Icono nombre="ajustes" /></button>
          <button type="button" className="fz__sec" onClick={bloquear}><Icono nombre="candado" /> Bloquear</button>
        </div>
      </div>

      {fallo && (
        <p className="fz__fallo" role="alert">
          {fallo} <button type="button" className="fz__enlace" onClick={() => setFallo(null)}>Cerrar</button>
        </p>
      )}

      <div className="fz__lienzo">
        <Resumen datos={datos} />
        <Presupuestos datos={datos} onEditar={(categoria) => setEditor({ tipo: 'presupuesto', categoria })} onNuevo={() => setEditor({ tipo: 'presupuesto' })} />
        <Fijos datos={datos} onPagar={pagar} onEditar={(f) => setEditor({ tipo: 'fijo', fijo: f })} onNuevo={() => setEditor({ tipo: 'fijo' })} />
        <Metas datos={datos} onAportar={aportar} onEditar={(g) => setEditor({ tipo: 'meta', meta: g })} onNueva={() => setEditor({ tipo: 'meta' })} />
        <Movimientos datos={datos} onEditar={(m) => setEditor({ tipo: 'movimiento', movimiento: m })} />
      </div>

      {aviso && (
        <div className="fz__aviso" role="status" key={aviso.k}>
          <span>{aviso.texto}</span>
          {aviso.deshacer && <button type="button" className="fz__aviso-btn" onClick={aviso.deshacer}>Deshacer</button>}
        </div>
      )}

      {editor?.tipo === 'movimiento' && (
        <EditorMovimiento
          datos={datos}
          movimiento={editor.movimiento}
          tipoInicial={editor.nuevo}
          onGuardar={async (d) => { await mutar(editor.movimiento ? '/movimientos/editar' : '/movimientos', editor.movimiento ? { ...d, ...id(editor.movimiento) } : d); cerrar() }}
          onBorrar={async () => { await mutar('/movimientos/borrar', id(editor.movimiento)); cerrar() }}
          onCerrar={cerrar}
        />
      )}
      {editor?.tipo === 'presupuesto' && (
        <EditorPresupuesto datos={datos} categoriaInicial={editor.categoria} onGuardar={async (categoria, importe) => { await mutar('/presupuestos', { categoria, importe }); cerrar() }} onCerrar={cerrar} />
      )}
      {editor?.tipo === 'fijo' && (
        <EditorFijo
          datos={datos}
          fijo={editor.fijo}
          onGuardar={async (d) => { await mutar(editor.fijo ? '/fijos/editar' : '/fijos', editor.fijo ? { ...d, ...id(editor.fijo) } : d); cerrar() }}
          onBorrar={async () => { await mutar('/fijos/borrar', id(editor.fijo)); cerrar() }}
          onCerrar={cerrar}
        />
      )}
      {editor?.tipo === 'meta' && (
        <EditorMeta
          meta={editor.meta}
          onGuardar={async (d) => { await mutar(editor.meta ? '/metas/editar' : '/metas', editor.meta ? { ...d, ...id(editor.meta) } : d); cerrar() }}
          onBorrar={async () => { await mutar('/metas/borrar', id(editor.meta)); cerrar() }}
          onCerrar={cerrar}
        />
      )}
      {editor?.tipo === 'aporte' && (
        <EditorAporte
          meta={editor.meta}
          onGuardar={async (importe) => {
            await mutar('/metas/aportar', { ...id(editor.meta), importe })
            cerrar()
            mostrar({ texto: importe > 0 ? `Aportación guardada en «${editor.meta.nombre}»` : `Retirada guardada de «${editor.meta.nombre}»`, deshacer: protegida(() => mutar('/metas/deshacer', id(editor.meta)).then(() => setAviso(null))) })
          }}
          onCerrar={cerrar}
        />
      )}
      {editor?.tipo === 'ajustes' && (
        <EditorAjustes
          datos={datos}
          onCategoria={(c) => mutar('/categorias', c)}
          onBorrarCategoria={(categoria) => mutar('/categorias/borrar', { id: categoria })}
          onCambiarPin={async (actual, nuevo) => { const r = await llamar('/pin/cambiar', { metodo: 'POST', cuerpo: { actual, nuevo } }); abrirSesion(r.token) }}
          onCerrar={cerrar}
        />
      )}
    </main>
  )
}
