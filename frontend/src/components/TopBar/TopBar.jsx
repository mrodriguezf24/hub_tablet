import { useRef, useState } from 'react'
import RuedaVistas from '../RuedaVistas/RuedaVistas.jsx'
import './TopBar.css'

const Flecha = ({ dir }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <path d={dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/**
 * Barra superior: estado de conexión (un LED), selector de página y acciones.
 * El selector abre una rueda con todas las páginas; las flechas y el deslizamiento dan la vuelta (ciclo).
 * `children` va al extremo derecho (p. ej. el menú de opciones).
 *
 * vistas: [{ id, label, jp? }]
 * estado: { texto, ok }  → solo se ve el LED; el texto queda para lectores de pantalla
 */
export default function TopBar({ vistas, vista, onVista, estado, accion, children }) {
  const [rueda, setRueda] = useState(false)
  const selector = useRef(null)
  const i = Math.max(0, vistas.findIndex((v) => v.id === vista))
  const actual = vistas[i]
  const ir = (paso) => onVista(vistas[(i + paso + vistas.length) % vistas.length].id)

  const cerrar = () => { setRueda(false); selector.current?.focus() }
  const elegir = (id) => { onVista(id); setRueda(false); selector.current?.focus() }

  return (
    <header className="topbar">
      <div className="topbar__izq">
        {estado && (
          <span
            className={'topbar__punto' + (estado.ok ? '' : ' is-error')}
            role="status"
            aria-label={estado.texto}
          />
        )}

        <nav className="topbar__nav" aria-label="Páginas">
          <button type="button" className="topbar__flecha" aria-label="Página anterior" onClick={() => ir(-1)}>
            <Flecha dir={-1} />
          </button>

          <button
            ref={selector}
            type="button"
            className={'topbar__selector' + (rueda ? ' is-open' : '')}
            aria-haspopup="menu"
            aria-expanded={rueda}
            aria-label={`Página: ${actual.label}. Abrir menú de páginas`}
            onClick={() => setRueda((v) => !v)}
          >
            {actual.jp && <span className="topbar__jp" aria-hidden="true">{actual.jp}</span>}
            <span className="topbar__nombre">{actual.label}</span>
            <svg className="topbar__rueda" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="12" cy="3" r="2" /><circle cx="19.5" cy="8.5" r="2" /><circle cx="16.6" cy="17.5" r="2" />
              <circle cx="7.4" cy="17.5" r="2" /><circle cx="4.5" cy="8.5" r="2" />
            </svg>
          </button>

          <button type="button" className="topbar__flecha" aria-label="Página siguiente" onClick={() => ir(1)}>
            <Flecha dir={1} />
          </button>
        </nav>
      </div>

      <div className="topbar__derecha">
        {accion && (
          <button type="button" className="topbar__accion" onClick={accion.onClick}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
            {accion.label}
          </button>
        )}
        {children}
      </div>

      {rueda && <RuedaVistas vistas={vistas} vista={vista} onElegir={elegir} onCerrar={cerrar} />}
    </header>
  )
}
