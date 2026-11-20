import { useEffect, useState } from 'react'
import Sheet from '../../../components/Sheet/Sheet.jsx'
import { aCentavos, aTexto, dinero, enPantalla, teclear } from '../calculos.js'
import Teclado, { ICONOS_TECLADO } from './Teclado.jsx'

/** Importe escrito con el teclado en pantalla. Avisa en centavos cada vez que cambia. */
function CampoImporte({ centavos, onCambiar, etiqueta = 'Importe' }) {
  const [texto, setTexto] = useState(aTexto(centavos))
  const pulsar = (tecla) => {
    const nuevo = teclear(texto, tecla)
    setTexto(nuevo)
    onCambiar(aCentavos(nuevo))
  }
  return (
    <div className="fz__importe">
      <span className="fz__etq">{etiqueta.toUpperCase()}</span>
      <output className="fz__importe-pantalla" aria-label={`${etiqueta}: ${dinero(aCentavos(texto))}`}>{enPantalla(texto)}</output>
      <Teclado
        onTecla={pulsar}
        izq={{ id: '.', etiqueta: '.' }}
        der={{ id: 'borrar', etiqueta: 'Borrar', icono: ICONOS_TECLADO.borrar, deshabilitada: texto === '' }}
      />
    </div>
  )
}

function Chips({ etiqueta, opciones, valor, onElegir }) {
  return (
    <div className="sheet__grupo">
      <span className="sheet__etiqueta">{etiqueta}</span>
      <div className="sheet__chips" role="radiogroup" aria-label={etiqueta}>
        {opciones.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={valor === o.id} className="sheet__chip" onClick={() => onElegir(o.id)}>{o.nombre}</button>
        ))}
      </div>
    </div>
  )
}

/** "Eliminar" con confirmación: la primera pulsación pide «¿Seguro?» y se retira sola si no se confirma. */
function Eliminar({ onEliminar, etiqueta = 'Eliminar' }) {
  const [seguro, setSeguro] = useState(false)
  useEffect(() => {
    if (!seguro) return
    const id = setTimeout(() => setSeguro(false), 4000)
    return () => clearTimeout(id)
  }, [seguro])
  return (
    <button type="button" className="sheet__boton sheet__boton--peligro" onClick={() => (seguro ? onEliminar() : setSeguro(true))} aria-live="polite">
      {seguro ? '¿Seguro? Eliminar' : etiqueta}
    </button>
  )
}

/** Ejecuta una acción del diálogo: muestra el error si falla (y no cierra); el padre cierra al terminar bien. */
function useAccion() {
  const [error, setError] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const ejecutar = async (f) => {
    setOcupado(true)
    setError(null)
    try { await f() } catch (e) { setError(e.message); setOcupado(false) }
  }
  return { error, ocupado, ejecutar, fallar: setError }
}

const ayer = (hoy) => {
  const [a, m, d] = hoy.split('-').map(Number)
  return new Date(a, m - 1, d - 1).toLocaleDateString('sv')
}

// ------------------------------------------------------------------ movimiento

const ULTIMA_CATEGORIA = 'hub.finanzas.categoria'
const leerUltima = () => { try { return localStorage.getItem(ULTIMA_CATEGORIA) } catch { return null } }

export function EditorMovimiento({ datos, movimiento, tipoInicial = 'gasto', onGuardar, onBorrar, onCerrar }) {
  const editando = Boolean(movimiento)
  const [tipo, setTipo] = useState(movimiento?.tipo ?? tipoInicial)
  const [centavos, setCentavos] = useState(movimiento?.importe ?? 0)
  const ultima = leerUltima()
  const [categoria, setCategoria] = useState(movimiento?.categoria ?? (datos.categorias.some((c) => c.id === ultima) ? ultima : datos.categorias[0]?.id))
  const [fecha, setFecha] = useState(movimiento?.fecha ?? datos.hoy)
  const [nota, setNota] = useState(movimiento?.nota ?? '')
  const { error, ocupado, ejecutar, fallar } = useAccion()

  const guardar = () => {
    if (centavos <= 0) { fallar('Escribe un importe mayor que cero.'); return }
    if (!categoria) { fallar('Elige una categoría.'); return }
    try { localStorage.setItem(ULTIMA_CATEGORIA, categoria) } catch {}
    ejecutar(() => onGuardar({ fecha, importe: centavos, tipo, categoria, nota }))
  }

  return (
    <Sheet titulo={editando ? 'Editar movimiento' : tipo === 'gasto' ? 'Nuevo gasto' : 'Nuevo ingreso'} onCerrar={onCerrar} ancho="46rem">
      <div className="fz__form">
        <div className="fz__form-campos">
          <Chips etiqueta="TIPO" opciones={[{ id: 'gasto', nombre: 'Gasto' }, { id: 'ingreso', nombre: 'Ingreso' }]} valor={tipo} onElegir={setTipo} />
          <Chips etiqueta="CATEGORÍA" opciones={datos.categorias} valor={categoria} onElegir={setCategoria} />
          <div className="sheet__grupo">
            <span className="sheet__etiqueta">FECHA</span>
            <div className="sheet__chips">
              <button type="button" className="sheet__chip" aria-pressed={fecha === datos.hoy} onClick={() => setFecha(datos.hoy)}>Hoy</button>
              <button type="button" className="sheet__chip" aria-pressed={fecha === ayer(datos.hoy)} onClick={() => setFecha(ayer(datos.hoy))}>Ayer</button>
              <input className="sheet__fecha fz__fecha" type="date" aria-label="Otra fecha" max={datos.hoy} value={fecha} onChange={(e) => e.target.value && setFecha(e.target.value)} />
            </div>
          </div>
          <div className="sheet__grupo">
            <label className="sheet__etiqueta" htmlFor="fz-nota">NOTA (OPCIONAL)</label>
            <input id="fz-nota" className="sheet__campo" value={nota} maxLength={80} placeholder="Dónde o en qué" onChange={(e) => setNota(e.target.value)} />
          </div>
        </div>
        <CampoImporte centavos={centavos} onCambiar={setCentavos} />
      </div>
      {error && <p className="sheet__error" role="alert">{error}</p>}
      <div className="sheet__acciones">
        {editando && <Eliminar onEliminar={() => ejecutar(onBorrar)} />}
        <button type="button" className="sheet__boton sheet__boton--sec" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="sheet__boton sheet__boton--pri" disabled={ocupado} onClick={guardar}>Guardar</button>
      </div>
    </Sheet>
  )
}

// ------------------------------------------------------------------ presupuesto

export function EditorPresupuesto({ datos, categoriaInicial, onGuardar, onCerrar }) {
  const sinPresupuesto = datos.categorias.find((c) => !datos.presupuestos[c.id])
  const [categoria, setCategoria] = useState(categoriaInicial ?? sinPresupuesto?.id ?? datos.categorias[0]?.id)
  const [centavos, setCentavos] = useState(datos.presupuestos[categoria] ?? 0)
  const [version, setVersion] = useState(0) // al cambiar de categoría, el teclado se reinicia con su importe
  const { error, ocupado, ejecutar, fallar } = useAccion()
  const actual = datos.presupuestos[categoria]
  const gastado = datos.por_categoria[categoria] ?? 0

  const elegir = (id) => { setCategoria(id); setCentavos(datos.presupuestos[id] ?? 0); setVersion((v) => v + 1) }

  return (
    <Sheet titulo="Presupuesto mensual" onCerrar={onCerrar} ancho="46rem">
      <div className="fz__form">
        <div className="fz__form-campos">
          <Chips etiqueta="CATEGORÍA" opciones={datos.categorias} valor={categoria} onElegir={elegir} />
          <p className="sheet__nota">
            {actual ? `Presupuesto actual: ${dinero(actual)}. ` : 'Esta categoría no tiene presupuesto. '}
            Este mes llevas {dinero(gastado)} en {datos.categorias.find((c) => c.id === categoria)?.nombre.toLowerCase()}.
            El presupuesto se repite cada mes.
          </p>
        </div>
        <CampoImporte key={version} centavos={centavos} onCambiar={setCentavos} etiqueta="Por mes" />
      </div>
      {error && <p className="sheet__error" role="alert">{error}</p>}
      <div className="sheet__acciones">
        {actual && <button type="button" className="sheet__boton sheet__boton--peligro" disabled={ocupado} onClick={() => ejecutar(() => onGuardar(categoria, null))}>Quitar presupuesto</button>}
        <button type="button" className="sheet__boton sheet__boton--sec" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="sheet__boton sheet__boton--pri" disabled={ocupado} onClick={() => (centavos > 0 ? ejecutar(() => onGuardar(categoria, centavos)) : fallar('Escribe un importe mayor que cero.'))}>Guardar</button>
      </div>
    </Sheet>
  )
}

// ------------------------------------------------------------------ pago fijo

const DIAS_HABITUALES = [1, 5, 10, 15, 20, 25, 30]

export function EditorFijo({ datos, fijo, onGuardar, onBorrar, onCerrar }) {
  const editando = Boolean(fijo)
  const [nombre, setNombre] = useState(fijo?.nombre ?? '')
  const [centavos, setCentavos] = useState(fijo?.importe ?? 0)
  const [dia, setDia] = useState(String(fijo?.dia ?? 1))
  const [categoria, setCategoria] = useState(fijo?.categoria ?? 'suscripciones')
  const { error, ocupado, ejecutar, fallar } = useAccion()

  const guardar = () => {
    const d = Number(dia)
    if (!nombre.trim()) { fallar('Ponle un nombre al pago.'); return }
    if (centavos <= 0) { fallar('Escribe un importe mayor que cero.'); return }
    if (!Number.isInteger(d) || d < 1 || d > 31) { fallar('El día del mes debe estar entre 1 y 31.'); return }
    ejecutar(() => onGuardar({ nombre: nombre.trim(), importe: centavos, dia: d, categoria }))
  }

  return (
    <Sheet titulo={editando ? 'Editar pago fijo' : 'Nuevo pago fijo'} onCerrar={onCerrar} ancho="46rem">
      <div className="fz__form">
        <div className="fz__form-campos">
          <div className="sheet__grupo">
            <label className="sheet__etiqueta" htmlFor="fz-fijo-nombre">NOMBRE</label>
            <input id="fz-fijo-nombre" className="sheet__campo" value={nombre} maxLength={40} placeholder="Alquiler, Spotify, móvil…" onChange={(e) => setNombre(e.target.value)} />
          </div>
          <div className="sheet__grupo">
            <label className="sheet__etiqueta" htmlFor="fz-fijo-dia">SE COBRA EL DÍA</label>
            <input id="fz-fijo-dia" className="sheet__campo fz__numero" type="number" inputMode="numeric" min={1} max={31} value={dia} onChange={(e) => setDia(e.target.value)} />
            <div className="sheet__chips">
              {DIAS_HABITUALES.map((d) => <button key={d} type="button" className="sheet__chip" aria-pressed={String(d) === dia} onClick={() => setDia(String(d))}>{d}</button>)}
            </div>
            <p className="sheet__nota">Cada mes. En los meses más cortos se cobra el último día.</p>
          </div>
          <Chips etiqueta="CATEGORÍA" opciones={datos.categorias} valor={categoria} onElegir={setCategoria} />
        </div>
        <CampoImporte centavos={centavos} onCambiar={setCentavos} />
      </div>
      {error && <p className="sheet__error" role="alert">{error}</p>}
      <div className="sheet__acciones">
        {editando && <Eliminar onEliminar={() => ejecutar(onBorrar)} />}
        <button type="button" className="sheet__boton sheet__boton--sec" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="sheet__boton sheet__boton--pri" disabled={ocupado} onClick={guardar}>Guardar</button>
      </div>
    </Sheet>
  )
}

// ------------------------------------------------------------------ meta de ahorro

export function EditorMeta({ meta, onGuardar, onBorrar, onCerrar }) {
  const editando = Boolean(meta)
  const [nombre, setNombre] = useState(meta?.nombre ?? '')
  const [centavos, setCentavos] = useState(meta?.objetivo ?? 0)
  const { error, ocupado, ejecutar, fallar } = useAccion()
  const guardar = () => {
    if (!nombre.trim()) { fallar('Ponle un nombre a la meta.'); return }
    if (centavos <= 0) { fallar('Escribe cuánto quieres juntar.'); return }
    ejecutar(() => onGuardar({ nombre: nombre.trim(), objetivo: centavos }))
  }
  return (
    <Sheet titulo={editando ? 'Editar meta' : 'Nueva meta de ahorro'} onCerrar={onCerrar} ancho="46rem">
      <div className="fz__form">
        <div className="fz__form-campos">
          <div className="sheet__grupo">
            <label className="sheet__etiqueta" htmlFor="fz-meta-nombre">NOMBRE</label>
            <input id="fz-meta-nombre" className="sheet__campo" value={nombre} maxLength={40} placeholder="Viaje, fondo de emergencia…" onChange={(e) => setNombre(e.target.value)} />
          </div>
          {editando && <p className="sheet__nota">Llevas ahorrado {dinero(meta.aportado)}. Cambiar el objetivo no toca lo que ya has aportado.</p>}
        </div>
        <CampoImporte centavos={centavos} onCambiar={setCentavos} etiqueta="Objetivo" />
      </div>
      {error && <p className="sheet__error" role="alert">{error}</p>}
      <div className="sheet__acciones">
        {editando && <Eliminar onEliminar={() => ejecutar(onBorrar)} />}
        <button type="button" className="sheet__boton sheet__boton--sec" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="sheet__boton sheet__boton--pri" disabled={ocupado} onClick={guardar}>Guardar</button>
      </div>
    </Sheet>
  )
}

export function EditorAporte({ meta, onGuardar, onCerrar }) {
  const [retirar, setRetirar] = useState(false)
  const [centavos, setCentavos] = useState(0)
  const { error, ocupado, ejecutar, fallar } = useAccion()
  const guardar = () => {
    if (centavos <= 0) { fallar('Escribe un importe mayor que cero.'); return }
    if (retirar && centavos > meta.aportado) { fallar(`Solo tienes ${dinero(meta.aportado)} ahorrado en esta meta.`); return }
    ejecutar(() => onGuardar(retirar ? -centavos : centavos))
  }
  return (
    <Sheet titulo={meta.nombre} onCerrar={onCerrar} ancho="38rem">
      <div className="fz__form">
        <div className="fz__form-campos">
          <Chips etiqueta="QUÉ HACES" opciones={[{ id: 'aportar', nombre: 'Aportar' }, { id: 'retirar', nombre: 'Retirar' }]} valor={retirar ? 'retirar' : 'aportar'} onElegir={(id) => setRetirar(id === 'retirar')} />
          <p className="sheet__nota">Llevas {dinero(meta.aportado)} de {dinero(meta.objetivo)}. El ahorro no cuenta como gasto del mes.</p>
        </div>
        <CampoImporte centavos={centavos} onCambiar={setCentavos} />
      </div>
      {error && <p className="sheet__error" role="alert">{error}</p>}
      <div className="sheet__acciones">
        <button type="button" className="sheet__boton sheet__boton--sec" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="sheet__boton sheet__boton--pri" disabled={ocupado} onClick={guardar}>{retirar ? 'Retirar' : 'Aportar'}</button>
      </div>
    </Sheet>
  )
}

// ------------------------------------------------------------------ ajustes (categorías y PIN)

function FilaCategoria({ categoria, onRenombrar, onBorrar }) {
  const [editando, setEditando] = useState(false)
  const [nombre, setNombre] = useState(categoria.nombre)
  const fija = categoria.id === 'otros'
  const guardar = async () => {
    if (nombre.trim() && nombre.trim() !== categoria.nombre) await onRenombrar(categoria.id, nombre.trim())
    setEditando(false)
  }
  return (
    <li className="fz__cat">
      {editando ? (
        <>
          <input className="sheet__campo fz__cat-campo" value={nombre} maxLength={30} autoFocus aria-label={`Nombre de ${categoria.nombre}`} onChange={(e) => setNombre(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && guardar()} />
          <button type="button" className="fz__btn" onClick={guardar}>Guardar</button>
        </>
      ) : (
        <>
          <span className="fz__cat-nombre">{categoria.nombre}</span>
          <button type="button" className="fz__btn" onClick={() => setEditando(true)}>Renombrar</button>
          {!fija && <Eliminar etiqueta="Borrar" onEliminar={() => onBorrar(categoria.id)} />}
        </>
      )}
    </li>
  )
}

export function EditorAjustes({ datos, onCategoria, onBorrarCategoria, onCambiarPin, onCerrar }) {
  const [nueva, setNueva] = useState('')
  const [actual, setActual] = useState('')
  const [nuevo, setNuevo] = useState('')
  const [mensaje, setMensaje] = useState(null)
  const { error, ejecutar, fallar } = useAccion()

  const anadir = () => nueva.trim() && ejecutar(async () => { await onCategoria({ nombre: nueva.trim() }); setNueva('') })
  const cambiarPin = () => ejecutar(async () => {
    if (!/^\d{4,6}$/.test(nuevo)) { fallar('El PIN nuevo debe tener entre 4 y 6 números.'); return }
    await onCambiarPin(actual, nuevo)
    setActual(''); setNuevo(''); setMensaje('PIN cambiado.')
  })

  return (
    <Sheet titulo="Ajustes de Finanzas" onCerrar={onCerrar} ancho="44rem">
      <div className="sheet__grupo">
        <span className="sheet__etiqueta">CATEGORÍAS</span>
        <ul className="fz__cats">
          {datos.categorias.map((c) => (
            <FilaCategoria key={c.id} categoria={c} onRenombrar={(id, nombre) => ejecutar(() => onCategoria({ id, nombre }))} onBorrar={(id) => ejecutar(() => onBorrarCategoria(id))} />
          ))}
        </ul>
        <div className="fz__cat-nueva">
          <input className="sheet__campo" value={nueva} maxLength={30} placeholder="Categoría nueva" aria-label="Categoría nueva" onChange={(e) => setNueva(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && anadir()} />
          <button type="button" className="sheet__boton sheet__boton--sec" onClick={anadir}>Añadir</button>
        </div>
        <p className="sheet__nota">Al borrar una categoría, sus movimientos pasan a «Otros» y se quita su presupuesto.</p>
      </div>

      <div className="sheet__grupo">
        <span className="sheet__etiqueta">CAMBIAR PIN</span>
        <div className="sheet__fila">
          <input className="sheet__campo" type="password" inputMode="numeric" maxLength={6} autoComplete="off" placeholder="PIN actual" aria-label="PIN actual" value={actual} onChange={(e) => setActual(e.target.value.replace(/\D/g, ''))} />
          <input className="sheet__campo" type="password" inputMode="numeric" maxLength={6} autoComplete="off" placeholder="PIN nuevo (4 a 6 números)" aria-label="PIN nuevo" value={nuevo} onChange={(e) => setNuevo(e.target.value.replace(/\D/g, ''))} />
        </div>
        <button type="button" className="sheet__boton sheet__boton--sec fz__cambiar" disabled={actual.length < 4 || nuevo.length < 4} onClick={cambiarPin}>Cambiar PIN</button>
        {mensaje && <p className="sheet__nota" role="status">{mensaje}</p>}
      </div>

      {error && <p className="sheet__error" role="alert">{error}</p>}
      <div className="sheet__acciones">
        <button type="button" className="sheet__boton sheet__boton--pri" onClick={onCerrar}>Listo</button>
      </div>
    </Sheet>
  )
}

