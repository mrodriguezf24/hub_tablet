import { useEffect, useRef, useState } from 'react'
import './RuedaVistas.css'

/**
 * Rueda de navegación (estilo selector de armas): las páginas se reparten por igual en un círculo,
 * así que añadir una más no exige tocar nada aquí. La primera queda arriba y se avanza en sentido horario.
 *
 * vistas: [{ id, label, jp? }]
 */
export default function RuedaVistas({ vistas, vista, onElegir, onCerrar }) {
  const n = vistas.length
  const actual = Math.max(0, vistas.findIndex((v) => v.id === vista))
  const [marca, setMarca] = useState(actual) // la que muestra el centro: la que se toca o enfoca
  const items = useRef([])

  // Más páginas, más radio; nunca más de lo que cabe en la pantalla
  const radio = Math.min(Math.max(8.5, n * 1.7), 14)

  useEffect(() => { items.current[actual]?.focus() }, [actual])

  const tecla = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); onCerrar(); return }
    const paso = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!paso) return
    e.preventDefault()
    const i = items.current.indexOf(document.activeElement)
    items.current[(Math.max(i, 0) + paso + n) % n]?.focus()
  }

  const sobre = vistas[marca] ?? vistas[actual]

  return (
    <div
      className="rueda-v"
      data-sin-deslizar
      style={{ '--r': `${radio}rem` }}
      onKeyDown={tecla}
      onClick={(e) => { if (e.target === e.currentTarget) onCerrar() }}
    >
      <div className="rueda-v__aro" role="menu" aria-label="Páginas">
        <i className="rueda-v__anillo" aria-hidden="true" />

        {vistas.map((v, i) => {
          const ang = (i / n) * Math.PI * 2
          return (
            <button
              key={v.id}
              ref={(el) => { items.current[i] = el }}
              type="button"
              role="menuitemradio"
              aria-checked={i === actual}
              className={'rueda-v__item' + (i === actual ? ' is-actual' : '')}
              style={{ '--x': Math.sin(ang).toFixed(4), '--y': (-Math.cos(ang)).toFixed(4), '--i': i }}
              onClick={() => onElegir(v.id)}
              onPointerEnter={() => setMarca(i)}
              onFocus={() => setMarca(i)}
            >
              {v.jp && <span className="rueda-v__jp" aria-hidden="true">{v.jp}</span>}
              <span className="rueda-v__nombre">{v.label}</span>
            </button>
          )
        })}

        <button type="button" className="rueda-v__centro" onClick={onCerrar} aria-label="Cerrar">
          <span className="rueda-v__centro-jp" aria-hidden="true">{sobre.jp}</span>
          <span className="rueda-v__centro-txt">{sobre.label}</span>
        </button>
      </div>
    </div>
  )
}
