import './TopBar.css'

/**
 * Barra superior: marca, navegación entre vistas y estado de sincronización.
 * `children` va al extremo derecho (p. ej. el selector de tema).
 *
 * vistas: [{ id, label }]
 * estado: { texto, ok }
 */
export default function TopBar({ marca, marcaJp, vistas, vista, onVista, estado, children }) {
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
