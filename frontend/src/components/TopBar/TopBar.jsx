import './TopBar.css'

/**
 * Barra superior: marca, navegación entre vistas y estado de sincronización.
 * `children` va al extremo derecho (p. ej. el selector de tema).
 *
 * vistas: [{ id, label }]
 * estado: { texto, ok }
 */
export default function TopBar({ marca, marcaJp, vistas, vista, onVista, estado, accion, children }) {
  return (
    <header className="topbar">
      <span className="topbar__marca">
        <span className="topbar__franja" aria-hidden="true" />
        {marca} {marcaJp && <span className="topbar__jp">{marcaJp}</span>}
      </span>

      <nav className="topbar__nav" aria-label="Vistas">
        {vistas.map((v) => (
          <button
            key={v.id}
            type="button"
            className={'topbar__tab' + (v.id === vista ? ' is-active' : '')}
            aria-current={v.id === vista ? 'page' : undefined}
            onClick={() => onVista(v.id)}
          >
            {v.label}
          </button>
        ))}
      </nav>

      <div className="topbar__derecha">
        {accion && (
          <button type="button" className="topbar__accion" onClick={accion.onClick}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
            {accion.label}
          </button>
        )}
        {estado && (
          <span className="topbar__estado" role="status">
            <span className={'topbar__punto' + (estado.ok ? '' : ' is-error')} aria-hidden="true" />
            {estado.texto}
          </span>
        )}
        {children}
      </div>
    </header>
  )
}
