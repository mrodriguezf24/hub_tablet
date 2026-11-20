import SegmentDisplay from '../../../components/SegmentDisplay/SegmentDisplay.jsx'

/** Título de una cara: nombre y kanji a la izquierda, dato de contexto a la derecha. */
export function Cabecera({ kanji, nombre, derecha }) {
  return (
    <header className="rm__cab">
      <h2 className="rm__titulo">
        <span className="rm__kanji" aria-hidden="true">{kanji}</span>
        <span className="rm__nombre">{nombre}</span>
      </h2>
      {derecha != null && <span className="rm__derecha">{derecha}</span>}
    </header>
  )
}

/** Botón de las caras. `pri` = la acción principal; `sec` = el resto. */
export function Boton({ variante = 'sec', className = '', ...resto }) {
  return <button type="button" className={`rm__btn rm__btn--${variante}${className ? ' ' + className : ''}`} {...resto} />
}

/** Cifras grandes más una parte pequeña (segundos o centésimas), como en el reloj. */
export function Cifras({ grande, pequeno, on, etiqueta }) {
  return (
    <div className="rm__cifras">
      <SegmentDisplay value={grande} size="var(--rm-cifra)" gap={0.07} on={on} label={etiqueta ?? grande} />
      {pequeno ? (
        <div aria-hidden="true">
          <SegmentDisplay value={pequeno} size="var(--rm-cifra-s)" gap={0.09} on={on} />
        </div>
      ) : null}
    </div>
  )
}

/** Barra de celdas (la misma del día transcurrido). `fraccion` de 0 a 1 = celdas encendidas. */
export function Celdas({ fraccion, celdas = 24, className = '' }) {
  const lleno = Math.round(Math.min(1, Math.max(0, fraccion)) * celdas)
  return (
    <div className={'rm__celdas' + (className ? ' ' + className : '')} aria-hidden="true">
      {Array.from({ length: celdas }, (_, i) => <i key={i} className={i < lleno ? 'is-on' : ''} />)}
    </div>
  )
}

/** Iconos dibujados con un mismo trazo (2 px, extremos redondos). */
export function Icono({ nombre }) {
  const trazos = {
    mas: <path d="M12 5v14M5 12h14" />,
    ajustes: <path d="M4 7h9M17 7h3M4 17h3M11 17h9M13 4v6M7 14v6" />,
    ciudades: <><circle cx="12" cy="12" r="8" /><path d="M4 12h16M12 4c2.5 2.3 3.5 5 3.5 8s-1 5.7-3.5 8c-2.5-2.3-3.5-5-3.5-8s1-5.7 3.5-8z" /></>,
  }
  return (
    <svg className="rm__icono" viewBox="0 0 24 24" width="1.25em" height="1.25em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {trazos[nombre]}
    </svg>
  )
}
