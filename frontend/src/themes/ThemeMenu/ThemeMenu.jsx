import { useEffect, useRef, useState } from 'react'
import { THEMES } from '../index.js'
import './ThemeMenu.css'

/**
 * Menú de opciones (⋮). Arriba, los temas (la lista sale de themes/index.js, así que un tema
 * nuevo aparece solo). Debajo, opciones de pantalla opcionales:
 *   acciones: [{ id, label, nota?, activo, disabled?, onElegir }]  (casillas que se marcan/desmarcan)
 * Cada muestra de color se pinta con data-theme del propio tema, sin colores escritos aquí.
 */
export default function ThemeMenu({ activo, onCambiar, acciones = [] }) {
  const [abierto, setAbierto] = useState(false)
  const raiz = useRef(null)
  const boton = useRef(null)
  const items = useRef([])

  useEffect(() => {
    if (!abierto) return
    const fuera = (e) => { if (!raiz.current?.contains(e.target)) setAbierto(false) }
    const tecla = (e) => { if (e.key === 'Escape') { setAbierto(false); boton.current?.focus() } }
    document.addEventListener('pointerdown', fuera)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('pointerdown', fuera)
      document.removeEventListener('keydown', tecla)
    }
  }, [abierto])

  // Al abrir, el foco va al tema activo
  useEffect(() => {
    if (abierto) items.current[Math.max(0, THEMES.findIndex((t) => t.id === activo))]?.focus()
  }, [abierto, activo])

  const mover = (e) => {
    const lista = items.current.filter((el) => el && !el.disabled)
    const i = lista.indexOf(document.activeElement)
    const destino = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: lista.length - 1 }[e.key]
    if (destino === undefined) return
    e.preventDefault()
    lista[(destino + lista.length) % lista.length]?.focus()
  }

  const elegirTema = (id) => {
    onCambiar(id)
    setAbierto(false)
    boton.current?.focus()
  }

  return (
    <div className="tmenu" ref={raiz}>
      <button
        ref={boton}
        type="button"
        className={'tmenu__btn' + (abierto ? ' is-open' : '')}
        aria-label="Opciones"
        aria-haspopup="menu"
        aria-expanded={abierto}
        onClick={() => setAbierto((v) => !v)}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" />
        </svg>
      </button>

      {abierto && (
        <div className="tmenu__panel" role="menu" aria-label="Opciones" onKeyDown={mover}>
          <div className="tmenu__titulo" aria-hidden="true">TEMA</div>
          {THEMES.map((t, i) => (
            <button
              key={t.id}
              ref={(el) => { items.current[i] = el }}
              type="button"
              role="menuitemradio"
              aria-checked={t.id === activo}
              className={'tmenu__item' + (t.id === activo ? ' is-active' : '')}
              onClick={() => elegirTema(t.id)}
            >
              <span className="tmenu__muestra" data-theme={t.id} aria-hidden="true" />
              <span className="tmenu__nombre">{t.name}</span>
              {t.id === activo && (
                <svg className="tmenu__check" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </button>
          ))}

          {acciones.length > 0 && (
            <>
              <div className="tmenu__sep" aria-hidden="true" />
              <div className="tmenu__titulo" aria-hidden="true">PANTALLA</div>
              {acciones.map((a, i) => (
                <button
                  key={a.id}
                  ref={(el) => { items.current[THEMES.length + i] = el }}
                  type="button"
                  role={a.tipo === 'accion' ? 'menuitem' : 'menuitemcheckbox'}
                  aria-checked={a.tipo === 'accion' ? undefined : a.activo}
                  disabled={a.disabled}
                  className={'tmenu__item' + (a.activo ? ' is-active' : '')}
                  onClick={() => { a.onElegir(); if (a.tipo === 'accion') setAbierto(false) }}
                >
                  <span className="tmenu__nombre">
                    {a.label}
                    {a.nota && <span className="tmenu__nota">{a.nota}</span>}
                  </span>
                  {a.tipo !== 'accion' && (
                    <span className={'tmenu__caja' + (a.activo ? ' is-on' : '')} aria-hidden="true">
                      {a.activo && (
                        <svg viewBox="0 0 24 24" width="14" height="14">
                          <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </span>
                  )}
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  )
}
