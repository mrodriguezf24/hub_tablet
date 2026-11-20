import { useState } from 'react'

/** Barra de celdas del hub: `fraccion` de 0 a 1. */
export function Celdas({ fraccion, celdas = 28, className = '' }) {
  const lleno = Math.max(0, Math.min(1, fraccion)) * celdas
  return (
    <div className={'mu__celdas' + (className ? ' ' + className : '')} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(fraccion * 100)} aria-label="Progreso de la canción">
      {Array.from({ length: celdas }, (_, i) => (
        <div key={i} className="mu__celda" style={{ '--fill': `${Math.min(1, Math.max(0, lleno - i)) * 100}%` }} />
      ))}
    </div>
  )
}

/** La portada, o —sin ella— un ecualizador quieto con los colores del tema. */
export function Portada({ url, alt, className = '' }) {
  const [rota, setRota] = useState(null) // la dirección que falló: si cambia la canción, se vuelve a intentar
  const hay = url && rota !== url
  return (
    <div className={'mu__marco' + (className ? ' ' + className : '')}>
      {hay ? (
        <img className="mu__img" src={url} alt={alt} referrerPolicy="no-referrer" onError={() => setRota(url)} />
      ) : (
        <svg className="mu__eq" viewBox="0 0 100 100" aria-hidden="true">
          {[34, 62, 82, 48, 70, 40, 24].map((h, i) => <rect key={i} x={9 + i * 12.5} y={92 - h} width="8" height={h} />)}
        </svg>
      )}
      <span className="mu__rejilla" aria-hidden="true" />
    </div>
  )
}
