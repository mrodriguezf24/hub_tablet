import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { muelle } from '../../../core/muelle.js'
import { useMovimientoReducido } from '../../../core/useMovimientoReducido.js'
import Alarma from './caras/Alarma.jsx'
import Mundial from './caras/Mundial.jsx'
import Cronometro from './caras/Cronometro.jsx'
import Temporizador from './caras/Temporizador.jsx'
import Pomodoro from './caras/Pomodoro.jsx'
import { Boton } from './piezas.jsx'
import './RelojModos.css'

/*
 * Las seis caras forman un bucle: Reloj → Alarma → Mundial → Cronómetro → Temporizador → Pomodoro → Reloj.
 * Dedo hacia la DERECHA = siguiente cara; dedo hacia la IZQUIERDA = la anterior (desde el Reloj, la última).
 * Cambiar SENTIDO a -1 invierte el gesto.
 */
const SENTIDO = 1

const CARAS = [
  { id: 'reloj', kanji: '現在時刻', nombre: 'Reloj' },
  { id: 'alarma', kanji: '目覚まし', nombre: 'Alarma', Cara: Alarma },
  { id: 'mundial', kanji: '世界時計', nombre: 'Mundial', Cara: Mundial },
  { id: 'crono', kanji: '計時', nombre: 'Cronómetro', Cara: Cronometro },
  { id: 'temporizador', kanji: 'タイマー', nombre: 'Temporizador', Cara: Temporizador },
  { id: 'pomodoro', kanji: '集中', nombre: 'Pomodoro', Cara: Pomodoro },
]
const N = CARAS.length
const mod = (n, m) => ((n % m) + m) % m

const UMBRAL_ARRASTRE = 10 // px antes de decidir si el gesto es horizontal
const DISTANCIA_CAMBIO = 0.3 // fracción del ancho que basta para cambiar de cara
const VELOCIDAD_CAMBIO = 420 // px/s: un golpe rápido cambia aunque sea corto
const PISTA_VISTA = 'hub.relojes.pista'

/**
 * Carrusel de relojes en bucle que sigue al dedo.
 *
 * - El contenido va pegado al dedo mientras se arrastra (se escribe `transform` directo, sin re-render).
 * - Al soltar, un muelle termina el movimiento con la velocidad del dedo: un golpe corto basta.
 * - Solo existen en pantalla la cara actual y sus dos vecinas; al terminar se recolocan y el bucle no tiene fin.
 * - Tocar el gesto en mitad de la animación la coge al vuelo, sin saltos.
 * - Con "reducir movimiento" no hay desplazamiento, solo un fundido breve.
 *
 * @param reloj    el contenido de la cara "Reloj" (cada composición del hub aporta el suyo)
 * @param escala   'compacta' | 'amplia': tamaño de las cifras de las demás caras
 */
export default function RelojModos({ reloj, relojes, ahora, escala = 'compacta' }) {
  const reducido = useMovimientoReducido()
  const [i, setI] = useState(0)
  const viewport = useRef(null)
  const pista = useRef(null)
  const pos = useRef(0)
  const anim = useRef(null)
  const g = useRef(null)
  const sinClick = useRef(false)

  const pintar = useCallback((x) => {
    pos.current = x
    if (pista.current) pista.current.style.transform = x ? `translate3d(${x}px,0,0)` : ''
  }, [])

  const fundir = useCallback(() => {
    pista.current?.animate?.([{ opacity: 0.35 }, { opacity: 1 }], { duration: 160, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })
  }, [])

  // Cambia la cara y recoloca la pista en el mismo fotograma (sin parpadeo)
  const confirmar = useCallback((paso) => {
    if (paso) flushSync(() => setI((k) => mod(k + paso * SENTIDO, N)))
    pintar(0)
  }, [pintar])

  const asentar = useCallback((objetivo, velocidad = 0) => {
    anim.current?.cancelar()
    anim.current = null
    const paso = Math.sign(objetivo)
    if (reducido) {
      confirmar(paso)
      if (paso) fundir()
      return
    }
    anim.current = muelle({
      desde: pos.current,
      hasta: objetivo,
      velocidad,
      alFrame: pintar,
      alTerminar: () => { anim.current = null; confirmar(paso) },
    })
  }, [reducido, pintar, confirmar, fundir])

  /** Un paso (adelante = +1) con la misma animación que el gesto; desde el teclado, sin animar. */
  const mover = useCallback((paso, { animar = true } = {}) => {
    if (!animar) { anim.current?.cancelar(); anim.current = null; confirmar(paso); return }
    const w = viewport.current?.clientWidth ?? 0
    asentar(paso * w)
  }, [asentar, confirmar])

  const irA = (k) => {
    if (k === i) return
    // Distancia más corta dentro del bucle, con signo (en pasos de gesto)
    let d = mod(k - i, N)
    if (d > N / 2) d -= N
    if (Math.abs(d) === 1) mover(d * SENTIDO)
    else { anim.current?.cancelar(); anim.current = null; pintar(0); setI(k); fundir() }
  }

  // --- Gesto ---
  const alBajar = (e) => {
    // Los diálogos (portal) también burbujean por React: solo cuenta lo que ocurre dentro del carrusel
    if (!viewport.current.contains(e.target)) return
    if (g.current || (e.pointerType === 'mouse' && e.button !== 0)) return
    if (e.target.closest('[data-sin-arrastre]')) return
    sinClick.current = false
    g.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, arrastra: false, base: 0, umbral: 0, muestras: [[e.timeStamp, e.clientX]] }
  }
  const alMover = (e) => {
    const q = g.current
    if (!q || e.pointerId !== q.id) return
    const dx = e.clientX - q.x0
    const dy = e.clientY - q.y0
    if (!q.arrastra) {
      if (Math.hypot(dx, dy) < UMBRAL_ARRASTRE) return
      if (Math.abs(dy) > Math.abs(dx)) { g.current = null; return } // es una pasada vertical: no es nuestra
      q.arrastra = true
      q.umbral = Math.sign(dx) * UMBRAL_ARRASTRE // para que no haya salto al empezar
      anim.current?.cancelar() // coger al vuelo una animación en curso
      anim.current = null
      let x = pos.current
      const w = viewport.current.clientWidth
      if (Math.abs(x) > w * 0.5) {
        // La animación casi había llegado: el cambio de cara se da por hecho y se sigue desde la nueva.
        // Así, dos golpes seguidos avanzan dos caras y la posición visual no salta.
        const paso = Math.sign(x)
        flushSync(() => setI((k) => mod(k + paso * SENTIDO, N)))
        x -= paso * w
        pintar(x)
      }
      q.base = x
      viewport.current.setPointerCapture(e.pointerId)
      viewport.current.dataset.arrastrando = ''
    }
    pintar(q.base + dx - q.umbral)
    q.muestras.push([e.timeStamp, e.clientX])
    while (q.muestras.length > 2 && e.timeStamp - q.muestras[0][0] > 100) q.muestras.shift()
  }
  const terminarGesto = (e, cancelado) => {
    const q = g.current
    if (!q || e.pointerId !== q.id) return
    g.current = null
    if (!q.arrastra) return
    delete viewport.current.dataset.arrastrando
    sinClick.current = true
    const w = viewport.current.clientWidth
    const m = q.muestras
    const dt = m.length > 1 ? (m[m.length - 1][0] - m[0][0]) / 1000 : 0
    const v = dt > 0 ? (m[m.length - 1][1] - m[0][1]) / dt : 0
    const x = pos.current
    let objetivo = 0
    if (!cancelado) {
      if (Math.abs(x) > w * DISTANCIA_CAMBIO) objetivo = Math.sign(x) * w
      else if (Math.abs(v) > VELOCIDAD_CAMBIO && Math.abs(x) > 24 && Math.sign(v) === Math.sign(x)) objetivo = Math.sign(x) * w
    }
    // Velocidad acotada: un gesto instantáneo no debe lanzar el muelle fuera de la pantalla
    asentar(objetivo, Math.max(-4000, Math.min(4000, v)))
  }

  // Un arrastre no debe acabar pulsando el botón que había debajo del dedo
  const alClickCaptura = (e) => {
    if (sinClick.current) { e.stopPropagation(); e.preventDefault(); sinClick.current = false }
  }

  // --- Pista de la primera vez: un pequeño empujón que enseña que se puede deslizar ---
  useEffect(() => {
    let visto = false
    try { visto = localStorage.getItem(PISTA_VISTA) === '1' } catch {}
    if (visto || reducido) return
    let anulado = false
    const id = setTimeout(() => {
      if (anulado || g.current || anim.current) return
      const w = viewport.current?.clientWidth ?? 0
      const ir = (hasta, siguiente) => {
        anim.current = muelle({ desde: pos.current, hasta, rigidez: 220, amortiguacion: 26, alFrame: pintar, alTerminar: () => { anim.current = null; siguiente?.() } })
      }
      ir(w * 0.075, () => ir(0, () => ir(w * 0.045, () => ir(0))))
      try { localStorage.setItem(PISTA_VISTA, '1') } catch {}
    }, 1400)
    return () => { anulado = true; clearTimeout(id) }
  }, [reducido, pintar])

  useEffect(() => () => anim.current?.cancelar(), [])

  // Teclado en las pestañas: flechas entre caras (sin animación: se repite mucho y es instantáneo)
  const alTeclearPestana = (e) => {
    const paso = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!paso) return
    e.preventDefault()
    const k = mod(i + paso, N)
    mover(paso * SENTIDO, { animar: false })
    requestAnimationFrame(() => viewport.current?.parentElement?.querySelector(`[data-cara="${CARAS[k].id}"]`)?.focus())
  }

  const aviso = relojes.sonando[0]
  const cara = (k) => {
    const c = CARAS[k]
    if (!c.Cara) return reloj
    return <c.Cara relojes={relojes} ahora={ahora} kanji={c.kanji} nombre={c.nombre} />
  }

  // Vecinas: a la izquierda (d = -1) va la siguiente y a la derecha (d = 1) la anterior (con SENTIDO = 1).
  // Así, al llevar el dedo a la derecha, lo que asoma por la izquierda es la siguiente cara.
  const slots = [-1, 0, 1].map((d) => ({ d, k: mod(i - d * SENTIDO, N) }))

  return (
    <div className={'rm rm--' + escala}>
      {aviso && (
        <div className="rm__aviso" role="alert">
          <div className="rm__aviso-txt">
            <strong>{aviso.titulo}</strong>
            <span>{aviso.detalle}{relojes.sonando.length > 1 ? ` · +${relojes.sonando.length - 1} más` : ''}</span>
          </div>
          {aviso.tipo === 'alarma' && <Boton onClick={() => relojes.posponer(aviso.id)}>Posponer {relojes.posponerMin} min</Boton>}
          <Boton variante="pri" onClick={() => relojes.detener(aviso.id)}>Detener</Boton>
        </div>
      )}

      <div
        ref={viewport}
        className="rm__viewport"
        role="region"
        aria-roledescription="carrusel"
        aria-label="Relojes"
        onPointerDown={alBajar}
        onPointerMove={alMover}
        onPointerUp={(e) => terminarGesto(e, false)}
        onPointerCancel={(e) => terminarGesto(e, true)}
        onClickCapture={alClickCaptura}
      >
        <div ref={pista} className="rm__pista">
          {slots.map(({ d, k }) => (
            <div
              key={CARAS[k].id}
              className="rm__cara"
              role="tabpanel"
              aria-label={CARAS[k].nombre}
              aria-hidden={d !== 0 || undefined}
              inert={d !== 0 || undefined}
              style={{ transform: `translateX(${d * 100}%)` }}
            >
              {cara(k)}
            </div>
          ))}
        </div>
      </div>

      <div className="rm__pie" role="tablist" aria-label="Elegir reloj" onKeyDown={alTeclearPestana}>
        {CARAS.map((c, k) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            data-cara={c.id}
            aria-selected={k === i}
            aria-label={c.nombre}
            tabIndex={k === i ? 0 : -1}
            className={'rm__tab' + (k === i ? ' is-on' : '')}
            onClick={() => irA(k)}
          >
            <i />
          </button>
        ))}
      </div>
    </div>
  )
}
