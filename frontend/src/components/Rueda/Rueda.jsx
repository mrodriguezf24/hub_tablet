import { useEffect, useRef, useState } from 'react'
import { muelle } from '../../core/muelle.js'
import { useMovimientoReducido } from '../../core/useMovimientoReducido.js'
import './Rueda.css'

const mod = (n, m) => ((n % m) + m) % m
const VISIBLES = [-2, -1, 0, 1, 2]

/**
 * Selector de número en rueda y en bucle (tras el máximo vuelve al mínimo).
 * Se arrastra en vertical con inercia, se toca el número de arriba o de abajo para dar un paso,
 * y con teclado funcionan las flechas. Es un `spinbutton` accesible.
 *
 * @param valor      número actual (controlado)
 * @param min/max    límites, ambos incluidos
 * @param onCambiar  recibe el número nuevo cada vez que otro número cruza el centro
 * @param etiqueta   nombre accesible ("Horas")
 * @param unidad     texto corto bajo la rueda ("h", "min")
 */
export default function Rueda({ valor, min = 0, max = 59, onCambiar, etiqueta, unidad }) {
  const n = max - min + 1
  const reducido = useMovimientoReducido()
  const raiz = useRef(null)
  const [p, setP] = useState(valor - min) // posición continua, en pasos
  const pRef = useRef(valor - min)
  const g = useRef(null)
  const anim = useRef(null)
  const ultimo = useRef(valor)

  const fijar = (x) => {
    pRef.current = x
    setP(x)
    const v = min + mod(Math.round(x), n)
    if (v !== ultimo.current) { ultimo.current = v; onCambiar(v) }
  }

  // Si el valor cambia desde fuera (un atajo, otro control) y nadie está tocando la rueda, se recoloca
  useEffect(() => {
    if (g.current || anim.current) return
    ultimo.current = valor
    pRef.current = valor - min
    setP(valor - min)
  }, [valor, min])

  useEffect(() => () => anim.current?.cancelar(), [])

  const asentar = (objetivo, velocidad = 0) => {
    anim.current?.cancelar()
    if (reducido) { fijar(objetivo); anim.current = null; return }
    anim.current = muelle({
      desde: pRef.current, hasta: objetivo, velocidad, rigidez: 360, amortiguacion: 34,
      alFrame: fijar,
      alTerminar: () => { anim.current = null; const e = mod(objetivo, n); pRef.current = e; setP(e) },
    })
  }

  const alBajar = (e) => {
    if (g.current || (e.pointerType === 'mouse' && e.button !== 0)) return
    anim.current?.cancelar()
    anim.current = null
    const alto = raiz.current.clientHeight / 3
    g.current = { id: e.pointerId, y0: e.clientY, p0: pRef.current, alto, movio: false, muestras: [[e.timeStamp, pRef.current]] }
    raiz.current.setPointerCapture(e.pointerId)
  }
  const alMover = (e) => {
    const q = g.current
    if (!q || e.pointerId !== q.id) return
    const dy = e.clientY - q.y0
    if (!q.movio && Math.abs(dy) < 6) return
    q.movio = true
    // Dedo hacia arriba = números hacia arriba = el valor sube
    fijar(q.p0 - dy / q.alto)
    q.muestras.push([e.timeStamp, pRef.current])
    while (q.muestras.length > 2 && e.timeStamp - q.muestras[0][0] > 100) q.muestras.shift()
  }
  const alSoltar = (e) => {
    const q = g.current
    if (!q || e.pointerId !== q.id) return
    g.current = null
    if (!q.movio) {
      // Toque: arriba de la franja central baja un paso, debajo sube uno
      const r = raiz.current.getBoundingClientRect()
      const y = e.clientY - (r.top + r.height / 2)
      if (y < -q.alto / 2) asentar(Math.round(pRef.current) - 1)
      else if (y > q.alto / 2) asentar(Math.round(pRef.current) + 1)
      return
    }
    const m = q.muestras
    const dt = m.length > 1 ? (m[m.length - 1][0] - m[0][0]) / 1000 : 0
    const v = dt > 0 ? (m[m.length - 1][1] - m[0][1]) / dt : 0 // pasos por segundo
    // La inercia suma como mucho unos pasos: un golpe fuerte no debe dar la vuelta a la rueda entera
    const vc = Math.max(-30, Math.min(30, v))
    asentar(Math.round(pRef.current + Math.max(-6, Math.min(6, vc * 0.12))), vc)
  }
  const alCancelar = () => {
    if (!g.current) return
    g.current = null
    asentar(Math.round(pRef.current))
  }

  const alTeclear = (e) => {
    const paso = { ArrowUp: 1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key]
    if (paso) {
      e.preventDefault()
      anim.current?.cancelar()
      anim.current = null
      onCambiar(min + mod(valor - min + paso, n))
    } else if (e.key === 'Home') { e.preventDefault(); onCambiar(min) }
    else if (e.key === 'End') { e.preventDefault(); onCambiar(max) }
  }

  const base = Math.round(p)
  const frac = p - base
  return (
    <div className="rueda">
      <div
        ref={raiz}
        className="rueda__caja"
        data-sin-arrastre=""
        role="spinbutton"
        tabIndex={0}
        aria-label={etiqueta}
        aria-valuenow={valor}
        aria-valuemin={min}
        aria-valuemax={max}
        onPointerDown={alBajar}
        onPointerMove={alMover}
        onPointerUp={alSoltar}
        onPointerCancel={alCancelar}
        onKeyDown={alTeclear}
      >
        <div className="rueda__banda" aria-hidden="true" />
        {VISIBLES.map((k) => {
          const d = k - frac
          const v = min + mod(base + k, n)
          return (
            <span
              key={k}
              className="rueda__num"
              aria-hidden="true"
              style={{ transform: `translateY(calc(var(--rueda-alto) * ${d.toFixed(3)}))`, opacity: Math.max(0.12, 1 - 0.7 * Math.min(1, Math.abs(d))) }}
            >
              {String(v).padStart(2, '0')}
            </span>
          )
        })}
      </div>
      {unidad && <span className="rueda__unidad" aria-hidden="true">{unidad}</span>}
    </div>
  )
}
