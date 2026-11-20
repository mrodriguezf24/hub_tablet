import { useEffect, useRef, useState } from 'react'
import SegmentDisplay from '../../../components/SegmentDisplay/SegmentDisplay.jsx'
import { NIVELES } from '../../../components/AlarmScreen/urgencia.js'
import { vibrar } from '../../../core/tablet.js'
import { cifra, ritmoDe } from '../progreso.js'

const CELDAS = 20
const MANTENER_MS = 1000 // lo que hay que mantener el dedo para marcarla como hecha
const MOVER_PX = 12 // si el dedo se mueve más que esto, es un desplazamiento y no una pulsación

/**
 * Un widget de rutina: barra de celdas que se llena según avanza el ciclo, los días (o usos) que faltan en
 * cifras grandes y el nivel de urgencia. Se marca como hecha manteniendo el dedo ~1 s: el widget se va
 * llenando y, si se suelta antes, se cancela.
 */
export default function Widget({ rutina, estado, ahora, onHecha, onUso, onEditar, onPista }) {
  const { nivel, vencida, fraccion } = estado
  const ritmo = ritmoDe(rutina, estado)
  const llenas = Math.round(Math.min(1, fraccion) * CELDAS)

  // --- Pulsación larga ---
  const [reteniendo, setReteniendo] = useState(false)
  const [hecha, setHecha] = useState(false)
  const p = useRef({ id: null, timer: 0, x: 0, y: 0, t0: 0 })
  const fin = useRef(0)
  useEffect(() => () => { clearTimeout(p.current.timer); clearTimeout(fin.current) }, [])

  const parar = () => {
    clearTimeout(p.current.timer)
    p.current.id = null
    setReteniendo(false)
  }
  const completar = () => {
    p.current.id = null
    setReteniendo(false)
    setHecha(true)
    clearTimeout(fin.current)
    fin.current = setTimeout(() => setHecha(false), 700)
    vibrar([18, 40, 18])
    onHecha()
  }
  const alBajar = (e) => {
    if (p.current.id !== null || (e.pointerType === 'mouse' && e.button !== 0)) return
    if (e.target.closest('[data-sin-mantener]')) return
    p.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t0: e.timeStamp, timer: setTimeout(completar, MANTENER_MS) }
    setReteniendo(true)
  }
  const alMover = (e) => {
    if (e.pointerId === p.current.id && Math.hypot(e.clientX - p.current.x, e.clientY - p.current.y) > MOVER_PX) parar()
  }
  const alSoltar = (e) => {
    if (e.pointerId !== p.current.id) return
    parar()
    onPista() // lo soltó antes de tiempo: se le recuerda cómo se marca
  }

  // --- La barra: al bajar (al marcarla hecha) las celdas se apagan en barrido, de derecha a izquierda ---
  const previas = useRef(llenas)
  const bajando = llenas < previas.current
  const hasta = previas.current
  useEffect(() => { previas.current = llenas })

  // Al aparecer, las celdas se encienden en cascada una sola vez
  const [monta, setMonta] = useState(true)
  useEffect(() => {
    const id = setTimeout(() => setMonta(false), 1200)
    return () => clearTimeout(id)
  }, [])

  const nombreNivel = NIVELES[nivel]
  const usos = rutina.regla.tipo === 'usos'
  const unidad = estado.unidad === 'usos' ? (Math.abs(estado.valor) === 1 ? 'USO' : 'USOS') : Math.abs(estado.valor) === 1 ? 'DÍA' : 'DÍAS'

  return (
    <li
      data-id={rutina.id}
      className={`ru__w nv-${nivel}${vencida ? ' is-vencida' : ''}${reteniendo ? ' is-reteniendo' : ''}${hecha ? ' is-hecha' : ''}`}
      onPointerDown={alBajar}
      onPointerMove={alMover}
      onPointerUp={alSoltar}
      onPointerCancel={parar}
      onContextMenu={(e) => e.preventDefault()}
    >
      {vencida && <div className="ru__hazard" aria-hidden="true" />}
      <div className="ru__relleno" aria-hidden="true" />

      <div className="ru__cuerpo">
        <header className="ru__cab">
          <h3 className="ru__nombre">{rutina.nombre}</h3>
          <button type="button" className="ru__editar" data-sin-mantener="" onClick={onEditar} aria-label={`Editar o marcar como hecha: ${rutina.nombre}`}>
            <svg viewBox="0 0 24 24" width="1.375rem" height="1.375rem" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3.5" />
            </svg>
          </button>
        </header>
        <p className="ru__regla">{estado.reglaTexto} · {estado.ultimaTexto}</p>

        <div className="ru__medio">
          <div
            className={'ru__celdas' + (monta ? ' monta' : '')}
            role="img"
            aria-label={`${Math.round(Math.min(1, fraccion) * 100)} % del ciclo. ${estado.texto}`}
          >
            {Array.from({ length: CELDAS }, (_, i) => (
              <i
                key={i}
                className={(i < llenas ? 'is-on' : '') + (i === llenas - 1 && llenas < CELDAS ? ' is-cabeza' : '')}
                style={{ '--i': i, '--d': bajando && i >= llenas && i < hasta ? `${(hasta - 1 - i) * 22}ms` : '0ms' }}
              />
            ))}
            {ritmo?.marca != null && <span className="ru__marca" style={{ left: `${ritmo.marca * 100}%` }} aria-hidden="true" title="Donde sueles hacerla" />}
          </div>

          <div className="ru__num" aria-hidden="true">
            <SegmentDisplay value={cifra(estado.valor)} size="2.5rem" gap={0.1} on={vencida ? 'var(--vencida-cifra, var(--nv))' : 'var(--nv)'} off={vencida ? 'var(--vencida-apagado, var(--seg-off))' : undefined} />
            <span className="ru__unidad">{unidad}</span>
          </div>
        </div>

        <footer className="ru__pie">
          <span className="ru__nivel">
            {nombreNivel.label} <span className="ru__nivel-jp" aria-hidden="true">{nombreNivel.jp}</span>
          </span>
          <span className="ru__vence">{reteniendo ? 'Mantén para marcar como hecha…' : estado.texto}</span>
        </footer>

        {usos && (
          <div className="ru__usos" data-sin-mantener="">
            <button type="button" className="ru__btn ru__btn--menos" onClick={() => onUso(-1)} disabled={rutina.usos <= 0} aria-label="Quitar un uso">−</button>
            <button type="button" className="ru__btn ru__btn--mas" onClick={() => onUso(1)}>+1 uso</button>
          </div>
        )}

        {ritmo && (
          <p className="ru__ritmo">
            {ritmo.texto}
            {ritmo.normal && ritmo.normal > ahora ? ` · lo normal: ${ritmo.normal.toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', '')}` : ''}
          </p>
        )}
      </div>
    </li>
  )
}
