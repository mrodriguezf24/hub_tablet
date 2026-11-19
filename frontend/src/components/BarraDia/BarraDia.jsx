import './BarraDia.css'

/** "DÍA TRANSCURRIDO 65 %" con una barra de celdas. `fraccion` va de 0 a 1. */
export default function BarraDia({ fraccion, celdas = 24, className = '' }) {
  const lleno = fraccion * celdas
  return (
    <div className={'barradia' + (className ? ' ' + className : '')}>
      <span className="barradia__texto">DÍA TRANSCURRIDO {Math.round(fraccion * 100)} %</span>
      <div className="barradia__barra" aria-hidden="true">
        {Array.from({ length: celdas }, (_, i) => (
          <div key={i} className="barradia__celda" style={{ '--fill': `${Math.min(1, Math.max(0, lleno - i)) * 100}%` }} />
        ))}
      </div>
    </div>
  )
}
