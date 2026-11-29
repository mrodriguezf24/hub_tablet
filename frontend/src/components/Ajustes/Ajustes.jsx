import { useEffect, useRef, useState } from 'react'
import Sheet from '../Sheet/Sheet.jsx'
import { FAMILIAS, familiaDe } from '../../themes/index.js'
import { MINUTOS_AMBIENTE } from '../../core/useAjustes.js'
import { useSonidos } from '../../core/sonidos.js'
import { useApi } from '../../core/useApi.js'
import './Ajustes.css'

const PESTANAS = [
  { id: 'temas', label: 'Temas' },
  { id: 'pantalla', label: 'Pantalla' },
  { id: 'cuentas', label: 'Cuentas' },
]

const COMANDOS = [
  { titulo: 'Google Calendar y Tasks (lectura y escritura)', cmd: 'python -m modules.tablero_vida.backend.google_login --escritura' },
  { titulo: 'Correo', cmd: 'python -m modules.correo.backend.login' },
]

function Marca() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** Casilla de una fila: nombre, nota opcional y caja marcada o no. */
function Casilla({ label, nota, activo, disabled, onElegir }) {
  return (
    <button type="button" role="checkbox" aria-checked={!!activo} disabled={disabled} className="aj__fila" onClick={onElegir}>
      <span className="aj__nombre">
        {label}
        {nota && <span className="aj__nota">{nota}</span>}
      </span>
      <span className={'aj__caja' + (activo ? ' is-on' : '')} aria-hidden="true">{activo && <Marca />}</span>
    </button>
  )
}

/** Opciones excluyentes en fila (el activo lleva aria-checked, como los chips de los diálogos). */
function Opciones({ etiqueta, valor, opciones, onElegir, disabled }) {
  return (
    <div className="sheet__grupo">
      <span className="sheet__etiqueta">{etiqueta}</span>
      <div className="sheet__chips" role="radiogroup" aria-label={etiqueta}>
        {opciones.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={o.id === valor} disabled={disabled} className="sheet__chip" onClick={() => onElegir(o.id)}>
            {o.name}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Muestra de color: se pinta con data-theme del tema que representa. */
function Muestra({ tema, nombre, activo, onElegir }) {
  return (
    <button type="button" role="radio" aria-checked={activo} className={'aj__tema' + (activo ? ' is-active' : '')} onClick={() => onElegir(tema)}>
      <span className="aj__muestra" data-theme={tema} aria-hidden="true" />
      <span className="aj__nombre">{nombre}</span>
      {activo && <Marca />}
    </button>
  )
}

function PestanaTemas({ tema, onCambiarTema }) {
  const actual = familiaDe(tema)
  const [idFamilia, setIdFamilia] = useState(actual.familia.id)
  const familia = FAMILIAS.find((f) => f.id === idFamilia) ?? FAMILIAS[0]
  // Composición elegida en una familia con composiciones: la del tema activo si es de esta familia
  const [compElegida, setCompElegida] = useState(actual.composicion)
  const comp = familia.composiciones?.find((c) => c.id === (actual.familia.id === familia.id ? actual.composicion : compElegida)) ?? familia.composiciones?.[0]

  return (
    <div className="aj__cuerpo">
      <Opciones etiqueta="Familia" valor={idFamilia} opciones={FAMILIAS} onElegir={setIdFamilia} />
      {familia.composiciones && (
        <Opciones
          etiqueta="Composición"
          valor={comp.id}
          opciones={familia.composiciones}
          onElegir={(id) => {
            setCompElegida(id)
            // Si ya se usa un tema de esta familia, se cambia a la misma paleta en la otra composición
            if (actual.familia.id === familia.id) onCambiarTema(familia.composiciones.find((c) => c.id === id).temas[actual.paleta])
          }}
        />
      )}
      <div className="sheet__grupo">
        <span className="sheet__etiqueta">{familia.composiciones ? 'Paleta' : 'Color'}</span>
        <div className="aj__temas" role="radiogroup" aria-label={familia.composiciones ? 'Paleta' : 'Color'}>
          {familia.composiciones
            ? familia.paletas.map((p) => <Muestra key={p.id} tema={comp.temas[p.id]} nombre={p.name} activo={comp.temas[p.id] === tema} onElegir={onCambiarTema} />)
            : familia.variantes.map((v) => <Muestra key={v.id} tema={v.id} nombre={v.name} activo={v.id === tema} onElegir={onCambiarTema} />)}
        </div>
      </div>
    </div>
  )
}

/** Sonidos: interruptor general, clics de interfaz, volumen y lote (con «Probar»). */
function SeccionSonidos() {
  const s = useSonidos()
  const nombreLote = (id) => s.lotes.find((l) => l.id === id)?.nombre ?? id
  return (
    <>
      <div className="sheet__grupo">
        <span className="sheet__etiqueta">Sonidos</span>
        <div className="aj__lista">
          <Casilla label="Activar los sonidos" nota="Si los apagas, tampoco suenan las alarmas" activo={s.activo} onElegir={() => s.activar(!s.activo)} />
          <Casilla label="Sonidos al tocar" nota="Clics, casillas, cambio de página y giro del reloj flip" activo={s.ui} disabled={!s.activo} onElegir={() => s.interfaz(!s.ui)} />
          <Casilla label="Seguir al tema" nota={s.ligar ? `Con este tema suena: ${nombreLote(s.loteActual)}` : 'Usa siempre el lote que elijas abajo'} activo={s.ligar} disabled={!s.activo} onElegir={() => s.ligar ? s.elegirLote(s.loteActual) : s.setLigar(true)} />
        </div>
      </div>
      <label className="sheet__grupo aj__volumen">
        <span className="sheet__etiqueta">Volumen · {s.volumen}%</span>
        <input
          type="range"
          min="0"
          max="100"
          step="5"
          value={s.volumen}
          disabled={!s.activo}
          onChange={(e) => s.volumenA(Number(e.target.value))}
          onPointerUp={() => s.probar(s.loteActual)}
          onKeyUp={() => s.probar(s.loteActual)}
        />
      </label>
      <div className="sheet__grupo">
        <span className="sheet__etiqueta">Lote de sonidos</span>
        <div className="aj__lista" role="radiogroup" aria-label="Lote de sonidos">
          {s.lotes.map((l) => (
            <div key={l.id} className="aj__lote">
              <button type="button" role="radio" aria-checked={l.id === s.loteActual} disabled={!s.activo} className="aj__fila" onClick={() => s.elegirLote(l.id)}>
                <span className="aj__nombre">{l.nombre}<span className="aj__nota">{l.descripcion}</span></span>
                <span className={'aj__caja aj__caja--radio' + (l.id === s.loteActual ? ' is-on' : '')} aria-hidden="true">{l.id === s.loteActual && <Marca />}</span>
              </button>
              <button type="button" className="aj__probar" disabled={!s.activo} aria-label={`Probar el lote ${l.nombre}`} onClick={() => s.probar(l.id)}>Probar</button>
            </div>
          ))}
          {s.lotes.length === 0 && <p className="sheet__nota aj__vacio">No se pudo leer la lista de lotes.</p>}
        </div>
      </div>
    </>
  )
}

function PestanaPantalla({ acciones, ajustes, vistas }) {
  const a = ajustes
  return (
    <div className="aj__cuerpo">
      <div className="sheet__grupo">
        <span className="sheet__etiqueta">Dispositivo</span>
        <div className="aj__lista">
          {acciones.map((x) => (
            x.tipo === 'accion' ? (
              <button key={x.id} type="button" className="aj__fila" disabled={x.disabled} onClick={x.onElegir}>
                <span className="aj__nombre">{x.label}{x.nota && <span className="aj__nota">{x.nota}</span>}</span>
              </button>
            ) : (
              <Casilla key={x.id} label={x.label} nota={x.nota} activo={x.activo} disabled={x.disabled} onElegir={x.onElegir} />
            )
          ))}
        </div>
      </div>

      <div className="sheet__grupo">
        <span className="sheet__etiqueta">Pantalla suspendida (modo ambiente)</span>
        <div className="aj__lista">
          <Casilla label="Activar el modo ambiente" nota="Una vista tenue cuando no se toca la pantalla" activo={a.ambienteActivo} onElegir={() => a.setAmbienteActivo(!a.ambienteActivo)} />
        </div>
      </div>
      <Opciones
        etiqueta="Minutos sin tocar antes de suspender"
        valor={String(a.minutosInactivo)}
        disabled={!a.ambienteActivo}
        opciones={[...new Set([...MINUTOS_AMBIENTE, a.minutosInactivo])].sort((x, y) => x - y).map((m) => ({ id: String(m), name: `${m} min` }))}
        onElegir={(m) => a.setMinutosInactivo(Number(m))}
      />
      <div className="sheet__grupo">
        <span className="sheet__etiqueta">No suspender en estas páginas</span>
        <div className="aj__lista aj__lista--cols">
          {vistas.map((v) => (
            <Casilla key={v.id} label={v.label} activo={a.paginasSinAmbiente.includes(v.id)} disabled={!a.ambienteActivo} onElegir={() => a.setSinAmbiente(v.id, !a.paginasSinAmbiente.includes(v.id))} />
          ))}
        </div>
      </div>
      <Opciones
        etiqueta="Al despertar, volver a"
        valor={a.despertarA}
        opciones={[{ id: 'ultima', name: 'La última página' }, { id: 'hoy', name: 'Hoy' }]}
        onElegir={a.setDespertarA}
      />
      <SeccionSonidos />
    </div>
  )
}

const ESTADOS = {
  ok: { texto: 'Conectada', clase: 'ok' },
  falta: { texto: 'Sin iniciar sesión', clase: 'mal' },
  caducada: { texto: 'Caducada', clase: 'mal' },
  permisos: { texto: 'Faltan permisos', clase: 'mal' },
  error: { texto: 'No se pudo comprobar', clase: 'mal' },
  desactivada: { texto: 'Desactivada', clase: 'off' },
}

function IconoEstado({ clase }) {
  const d = clase === 'ok' ? 'M5 12.5l4.5 4.5L19 7.5' : clase === 'off' ? 'M6 12h12' : 'M12 6v7M12 17.5v.5'
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
  )
}

function Comando({ cmd }) {
  const [copiado, setCopiado] = useState(false)
  const copiar = async () => {
    try { await navigator.clipboard.writeText(cmd); setCopiado(true); setTimeout(() => setCopiado(false), 1800) } catch { /* sin permiso: el texto se puede seleccionar a mano */ }
  }
  return (
    <div className="aj__cmd">
      <code>{cmd}</code>
      <button type="button" className="sheet__chip" onClick={copiar}>{copiado ? 'Copiado' : 'Copiar'}</button>
    </div>
  )
}

/** Estado de las sesiones (Google y correo). Solo informa: conectar una cuenta se hace con el comando, en el PC. */
function PestanaCuentas() {
  const [forzar, setForzar] = useState(0)
  const [esperando, setEsperando] = useState(false)
  const api = useApi('/api/cuentas/estado' + (forzar ? `?forzar=${forzar}` : ''), 120000)
  const visto = useRef(null)
  // El botón pide una comprobación nueva; "Comprobando…" dura hasta que llega la respuesta siguiente
  useEffect(() => { if (esperando && api.actualizado !== visto.current) setEsperando(false) }, [api.actualizado, esperando])
  const comprobar = () => { visto.current = api.actualizado; setEsperando(true); setForzar(Date.now()) }
  const cuentas = api.data?.cuentas

  return (
    <div className="aj__cuerpo">
      <p className="sheet__nota">
        Las cuentas se conectan desde el PC donde corre el hub, no desde la tablet. Si una sesión caduca o falta, ejecuta su comando en una terminal, dentro de la carpeta del proyecto.
      </p>
      {api.data?.modo === 'demo' && <p className="sheet__nota">El hub está en modo demo: usa datos de ejemplo y no necesita ninguna cuenta.</p>}

      {!cuentas && !api.error && <p className="sheet__nota" role="status">Comprobando las sesiones…</p>}
      {!cuentas && api.error && (
        <>
          <p className="sheet__error" role="alert">{api.error}</p>
          {COMANDOS.map((c) => (
            <div key={c.cmd} className="sheet__grupo"><span className="sheet__etiqueta">{c.titulo}</span><Comando cmd={c.cmd} /></div>
          ))}
        </>
      )}

      {cuentas && (
        <ul className="aj__cuentas" aria-label="Cuentas">
          {cuentas.map((c) => {
            const e = ESTADOS[c.estado] ?? ESTADOS.error
            return (
              <li key={c.id} className="aj__cuenta">
                <div className="aj__cuenta-cab">
                  <span className="aj__cuenta-nombre">{c.nombre}</span>
                  <span className={`aj__est aj__est--${e.clase}`}><IconoEstado clase={e.clase} />{e.texto}</span>
                </div>
                <p className="aj__cuenta-txt">{c.permisos && <b>{c.permisos}. </b>}{c.detalle}</p>
                {c.comando && <Comando cmd={c.comando} />}
              </li>
            )
          })}
        </ul>
      )}

      <div className="aj__cuentas-pie">
        <button type="button" className="sheet__chip" disabled={esperando} onClick={comprobar}>{esperando ? 'Comprobando…' : 'Comprobar de nuevo'}</button>
        <p className="sheet__nota">Por seguridad, este panel nunca muestra tokens, claves ni direcciones de correo.</p>
      </div>
    </div>
  )
}

/**
 * Botón ⋮ y panel de Ajustes con pestañas: Temas, Pantalla y Cuentas.
 *   tema / onCambiarTema: tema activo y cambiador
 *   acciones: casillas del dispositivo (pantalla completa, siempre encendida, vibración, instalar)
 *   ajustes: lo que devuelve useAjustes; vistas: las páginas del hub (para las excepciones del modo ambiente)
 */
export default function Ajustes({ tema, onCambiarTema, acciones = [], ajustes, vistas }) {
  const [abierto, setAbierto] = useState(false)
  const [pestana, setPestana] = useState('temas')
  const tabs = useRef([])

  const alTeclear = (e) => {
    const i = PESTANAS.findIndex((p) => p.id === pestana)
    const destino = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: PESTANAS.length - 1 }[e.key]
    if (destino === undefined) return
    e.preventDefault()
    const n = (destino + PESTANAS.length) % PESTANAS.length
    setPestana(PESTANAS[n].id)
    tabs.current[n]?.focus()
  }

  return (
    <>
      <button type="button" className={'tmenu__btn' + (abierto ? ' is-open' : '')} aria-label="Ajustes" aria-haspopup="dialog" aria-expanded={abierto} onClick={() => setAbierto(true)}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" />
        </svg>
      </button>
      {abierto && (
        <Sheet titulo="Ajustes" ancho="40rem" onCerrar={() => setAbierto(false)}>
          <div className="aj__tabs" role="tablist" aria-label="Ajustes" onKeyDown={alTeclear}>
            {PESTANAS.map((p, i) => (
              <button
                key={p.id}
                ref={(el) => { tabs.current[i] = el }}
                type="button"
                role="tab"
                id={`aj-tab-${p.id}`}
                aria-selected={p.id === pestana}
                aria-controls="aj-panel"
                tabIndex={p.id === pestana ? 0 : -1}
                className="aj__tab"
                onClick={() => setPestana(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div id="aj-panel" role="tabpanel" aria-labelledby={`aj-tab-${pestana}`} className="aj__panel">
            {pestana === 'temas' && <PestanaTemas tema={tema} onCambiarTema={onCambiarTema} />}
            {pestana === 'pantalla' && <PestanaPantalla acciones={acciones} ajustes={ajustes} vistas={vistas} />}
            {pestana === 'cuentas' && <PestanaCuentas />}
          </div>
          <div className="sheet__acciones">
            <button type="button" className="sheet__boton sheet__boton--pri" onClick={() => setAbierto(false)}>Listo</button>
          </div>
        </Sheet>
      )}
    </>
  )
}
