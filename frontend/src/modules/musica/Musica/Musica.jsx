import { useEffect, useState } from 'react'
import Panel from '../../../components/Panel/Panel.jsx'
import Sheet from '../../../components/Sheet/Sheet.jsx'
import { useApi } from '../../../core/useApi.js'
import { mmss, useMusica } from '../useMusica.js'
import { Celdas, Portada } from './piezas.jsx'
import './Musica.css'

const Icono = ({ d, relleno = true, tam = 28 }) => (
  <svg viewBox="0 0 24 24" width={tam} height={tam} aria-hidden="true">
    <path d={d} fill={relleno ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
  </svg>
)
const ANTERIOR = 'M6 5h2.5v14H6zM20 5v14L9.5 12z'
const SIGUIENTE = 'M15.5 5H18v14h-2.5zM4 5l10.5 7L4 19z'
const PLAY = 'M7 4.5v15L19.5 12z'
const PAUSA = 'M6.5 4.5h3.8v15H6.5zM13.7 4.5h3.8v15h-3.8z'
const ALEATORIO = 'M3 7h3.5c5 0 6 10 11 10H21M3 17h3.5c1.6 0 2.8-.9 3.8-2.2M21 7h-3.5c-1.6 0-2.8.9-3.8 2.2M18.5 4.5L21 7l-2.5 2.5M18.5 14.5L21 17l-2.5 2.5'
const CORAZON = 'M12 20.5C5 15.3 3 12 3 8.8A4.8 4.8 0 0 1 7.8 4C9.6 4 11.1 4.9 12 6.3 12.9 4.9 14.4 4 16.2 4A4.8 4.8 0 0 1 21 8.8C21 12 19 15.3 12 20.5z'
const ALTAVOZ = 'M4 9.5h3.5L12 6v12l-4.5-3.5H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11'
const BLOQUEADO = (que) => `Spotify no deja cambiar ${que} con lo que suena ahora (pasa con las mezclas que hace Spotify). Prueba con una de tus listas o un álbum.`

/** Control del volumen: se mueve en pantalla al instante y se envía al soltar. */
function Volumen({ valor, onEnviar }) {
  const [local, setLocal] = useState(null)
  useEffect(() => setLocal(null), [valor])
  if (valor == null) return null // aparatos como la tablet llevan su propio volumen: no se muestra nada
  const v = local ?? valor
  const soltar = () => {
    if (local === null || local === valor) { setLocal(null); return }
    onEnviar(local).finally(() => setLocal(null))
  }
  return (
    <label className="mu__volumen" data-sin-deslizar>
      <Icono d={ALTAVOZ} relleno={false} tam={26} />
      <input
        type="range"
        min="0"
        max="100"
        step="1"
        value={v}
        aria-label="Volumen"
        onChange={(e) => setLocal(Number(e.target.value))}
        onPointerUp={soltar}
        onKeyUp={soltar}
      />
      <span className="mu__vol-n">{v}</span>
    </label>
  )
}

/** La barra de progreso: tocar un punto salta a ese momento; con teclado, flechas ±10 s. */
function Posicion({ progreso, duracion, onBuscar }) {
  const saltar = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    onBuscar(Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * duracion))
  }
  const teclear = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    onBuscar(Math.min(duracion, Math.max(0, progreso + (e.key === 'ArrowRight' ? 10000 : -10000))))
  }
  return (
    <div className="mu__tiempo">
      <span className="mu__hora">{mmss(progreso)}</span>
      <div
        className="mu__buscar"
        role="slider"
        tabIndex={0}
        aria-label="Posición en la canción"
        aria-valuemin={0}
        aria-valuemax={duracion}
        aria-valuenow={progreso}
        aria-valuetext={`${mmss(progreso)} de ${mmss(duracion)}`}
        data-sin-deslizar
        onPointerUp={saltar}
        onKeyDown={teclear}
      >
        <Celdas fraccion={duracion ? progreso / duracion : 0} />
      </div>
      <span className="mu__hora">{mmss(duracion)}</span>
    </div>
  )
}

/** Lista de aparatos donde reproducir. Se pide al abrirla, así siempre está al día. */
function Aparatos({ onElegir, onCerrar }) {
  const api = useApi('/api/musica/aparatos', 5000)
  const lista = api.data?.aparatos ?? []
  return (
    <Sheet titulo="Reproducir en" onCerrar={onCerrar} ancho="32rem">
      {api.error && !api.data && <p className="sheet__error" role="alert">{api.error}</p>}
      {!api.data && !api.error && <p className="sheet__nota">Buscando aparatos…</p>}
      {api.data && lista.length === 0 && <p className="sheet__nota">No hay ningún aparato con Spotify abierto. Abre Spotify en el móvil, el PC o la tablet y vuelve aquí.</p>}
      <ul className="mu__aparatos">
        {lista.map((a) => (
          <li key={a.id}>
            <button type="button" className={'mu__aparato-op' + (a.activo ? ' is-activo' : '')} onClick={() => onElegir(a.id)} aria-pressed={a.activo}>
              <span className="mu__aparato-nombre">{a.nombre}</span>
              <span className="mu__aparato-tipo">{a.activo ? 'Sonando aquí' : a.tipo}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="sheet__acciones">
        <button type="button" className="sheet__boton sheet__boton--sec" onClick={onCerrar}>Cerrar</button>
      </div>
    </Sheet>
  )
}

/** Página Música: lo que suena en tu Spotify y sus controles. */
export default function Musica() {
  const m = useMusica(4000)
  const [error, setError] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const [aparatos, setAparatos] = useState(false)
  const d = m.d

  const mandar = async (accion, valor, extra) => {
    setOcupado(true)
    setError(null)
    try { await m.control(accion, valor, extra) } catch (e) { setError(e.message) }
    setOcupado(false)
  }
  const elegirAparato = async (id) => {
    setAparatos(false)
    await mandar('aparato', id)
  }

  let cuerpo
  if (!d && m.error) {
    cuerpo = <Mensaje titulo="No hay conexión con el hub" texto={m.error} error />
  } else if (!d) {
    cuerpo = <Mensaje titulo="Cargando…" />
  } else if (!d.conectado) {
    cuerpo = <Mensaje titulo="Spotify no está conectado" texto={d.aviso} ayuda="Se conecta una sola vez, desde el PC. El README del módulo Música explica los pasos." />
  } else if (!d.hay_pista) {
    cuerpo = (
      <Mensaje titulo="No suena nada" texto="Abre Spotify en el móvil o el PC y pon algo: aparecerá aquí en unos segundos. O pasa la música a un aparato de la lista.">
        <button type="button" className="mu__boton mu__boton--texto" onClick={() => setAparatos(true)}>Elegir aparato</button>
        {error && <p className="mu__error" role="alert">{error}</p>}
      </Mensaje>
    )
  } else {
    cuerpo = (
      <div className="mu__cuerpo">
        <Portada url={d.portada} alt={`Portada de ${d.album || d.titulo}`} className="mu__portada" />
        <div className="mu__info">
          <div className="mu__cab">
            <span>{d.sonando ? 'SONANDO' : 'EN PAUSA'} <span className="mu__jp">{d.sonando ? '再生中' : '一時停止'}</span></span>
            <button type="button" className="mu__aparato" onClick={() => setAparatos(true)} aria-label={`Sonando en ${d.dispositivo || 'otro aparato'}. Cambiar de aparato`}>
              {d.dispositivo || 'Aparato'}<span aria-hidden="true"> ▾</span>
            </button>
          </div>
          <h2 className="mu__titulo">{d.titulo}</h2>
          <p className="mu__artistas">{d.artistas}</p>
          {d.album && <p className="mu__album">{d.album}</p>}

          <Posicion progreso={m.progreso} duracion={d.duracion_ms} onBuscar={(ms) => mandar('buscar', ms)} />

          <div className="mu__controles">
            <div className="mu__grupo" role="group" aria-label="Reproducción">
              <button type="button" className="mu__boton" onClick={() => mandar('anterior')} disabled={ocupado} aria-label="Canción anterior"><Icono d={ANTERIOR} /></button>
              <button type="button" className="mu__boton mu__boton--play" onClick={() => mandar(d.sonando ? 'pause' : 'play')} disabled={ocupado} aria-label={d.sonando ? 'Pausar' : 'Reproducir'}>
                <Icono d={d.sonando ? PAUSA : PLAY} />
              </button>
              <button type="button" className="mu__boton" onClick={() => mandar('siguiente')} disabled={ocupado} aria-label="Canción siguiente"><Icono d={SIGUIENTE} /></button>
            </div>
            <div className="mu__grupo" role="group" aria-label="Opciones">
              <button type="button" className={'mu__boton mu__boton--modo' + (d.permite_aleatorio === false ? ' is-bloqueado' : '')} aria-pressed={d.aleatorio} aria-disabled={d.permite_aleatorio === false} onClick={() => (d.permite_aleatorio === false ? setError(BLOQUEADO('el aleatorio')) : mandar('aleatorio', !d.aleatorio))} disabled={ocupado} aria-label={d.aleatorio ? 'Aleatorio: activado' : 'Aleatorio: desactivado'}>
                <Icono d={ALEATORIO} relleno={false} />
              </button>
              {d.uri && (
                <button type="button" className="mu__boton mu__boton--modo" aria-pressed={d.me_gusta === true} onClick={() => mandar('megusta', d.me_gusta !== true, { uri: d.uri })} disabled={ocupado} aria-label={d.me_gusta ? 'Quitar de Me gusta' : 'Guardar en Me gusta'}>
                  <Icono d={CORAZON} relleno={d.me_gusta === true} />
                </button>
              )}
            </div>
          </div>
          <Volumen valor={d.volumen} onEnviar={(v) => mandar('volumen', v)} />
          {error && <p className="mu__error" role="alert">{error}</p>}
          {d.demo && <p className="mu__demo">Canción de ejemplo. Conecta Spotify para ver la tuya.</p>}
        </div>
      </div>
    )
  }

  return (
    <main className="mu">
      <Panel hazard className="mu__panel">
        <span className="mu__kanji" aria-hidden="true">音楽</span>
        {cuerpo}
      </Panel>
      {aparatos && <Aparatos onElegir={elegirAparato} onCerrar={() => setAparatos(false)} />}
    </main>
  )
}

function Mensaje({ titulo, texto, ayuda, error = false, children }) {
  return (
    <div className="mu__mensaje" role={error ? 'alert' : 'status'}>
      <Portada url="" alt="" className="mu__portada mu__portada--vacia" />
      <div className="mu__info">
        <h2 className="mu__titulo">{titulo}</h2>
        {texto && <p className="mu__artistas">{texto}</p>}
        {ayuda && <p className="mu__album">{ayuda}</p>}
        {children}
      </div>
    </div>
  )
}
