import './PantallaInicio.css'

/**
 * Pantalla de arranque: el navegador solo permite la pantalla completa tras un gesto,
 * así que se pide un toque. El primer clic o tecla (lo gestiona useTablet) la activa.
 */
export default function PantallaInicio() {
  return (
    <div className="inicio" role="dialog" aria-modal="true" aria-label="Toca la pantalla para empezar">
      <div className="inicio__caja">
        <svg className="inicio__icono" viewBox="0 0 48 48" width="56" height="56" aria-hidden="true">
          <path d="M6 18V6h12M30 6h12v12M42 30v12H30M18 42H6V30" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="square" />
        </svg>
        <p className="inicio__titulo">Toca la pantalla para empezar</p>
        <p className="inicio__sub">El hub se abrirá a pantalla completa</p>
      </div>
    </div>
  )
}
