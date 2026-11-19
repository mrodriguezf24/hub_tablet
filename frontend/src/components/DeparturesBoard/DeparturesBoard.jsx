import './DeparturesBoard.css'

/*
 * Panel de salidas genérico (cabecera, columnas, filas LED, filas vacías).
 * No sabe nada de agenda ni tareas: recibe columnas y filas.
 *
 * columns: [{ key, label, width? }]     width = longitud CSS; sin width, la columna ocupa el resto
 * rows:    [{ id, state?, cells, onSelect? }]  state: 'hot' (resaltada, p. ej. "AHORA") | 'dim' (apagada)
 *          onSelect: si existe, la fila se puede tocar (o activar con Enter)
 *          cells = { [key]: 'texto' | { text, tone: 'high' } }
 * visibleRows: filas del panel; si sobran filas se muestran las vigentes (y una anterior de contexto),
 *              si faltan se rellenan con filas vacías.
 * message / error: texto de aviso en la primera fila cuando no hay filas.
 */

function ventana(rows, visibles) {
  if (rows.length <= visibles) return rows
  const primera = rows.findIndex((r) => r.state !== 'dim')
  const desde = primera < 0 ? rows.length - visibles : Math.min(Math.max(0, primera - 1), rows.length - visibles)
  return rows.slice(desde, desde + visibles)
}

const anchoColumna = (c) => (c.width ? { flex: `0 0 ${c.width}` } : { flex: '1 1 0', minWidth: 0 })

export default function DeparturesBoard({ title, subtitle, columns, rows, visibleRows = 6, message, error, className = '', ...resto }) {
  const mostradas = ventana(rows, visibleRows)
  const hayAviso = rows.length === 0 && (message || error)
  const claveAviso = (columns[1] ?? columns[0]).key
  const relleno = Math.max(0, visibleRows - (hayAviso ? 1 : mostradas.length))

  return (
    <section className={'board' + (className ? ' ' + className : '')} aria-label={title} {...resto}>
      <div className="board__cuerpo">
        <header className="board__cabecera">
          <h2 className="board__titulo">{title}</h2>
          {subtitle && <span className="board__subtitulo">{subtitle}</span>}
        </header>

        <div role="table" aria-label={title}>
          <div role="row" className="board__fila board__fila--cab">
            {columns.map((c) => (
              <div key={c.key} role="columnheader" className="board__col-cab" style={anchoColumna(c)}>{c.label}</div>
            ))}
          </div>

          {hayAviso && (
            <div role="row" className="board__fila">
              {columns.map((c) => (
                <div
                  key={c.key}
                  role="cell"
                  className={'board__celda' + (c.key === claveAviso && error ? ' board__celda--high' : '')}
                  style={anchoColumna(c)}
                >
                  {c.key === claveAviso ? (error || message) : ''}
                </div>
              ))}
            </div>
          )}

          {!hayAviso && mostradas.map((r) => (
            <div
              key={r.id}
              role="row"
              className={'board__fila' + (r.state ? ` board__fila--${r.state}` : '') + (r.onSelect ? ' board__fila--tocable' : '')}
              {...(r.onSelect
                ? {
                    tabIndex: 0,
                    onClick: r.onSelect,
                    onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); r.onSelect() } },
                  }
                : {})}
            >
              {columns.map((c) => {
                const v = r.cells[c.key]
                const texto = typeof v === 'object' && v !== null ? v.text : v
                const tono = typeof v === 'object' && v !== null ? v.tone : undefined
                return (
                  <div key={c.key} role="cell" className={'board__celda' + (tono ? ` board__celda--${tono}` : '')} style={anchoColumna(c)}>
                    {texto}
                  </div>
                )
              })}
            </div>
          ))}

          {Array.from({ length: relleno }, (_, i) => (
            <div key={'v' + i} role="row" aria-hidden="true" className="board__fila board__fila--vacia">
              {columns.map((c) => <div key={c.key} role="cell" className="board__celda" style={anchoColumna(c)} />)}
            </div>
          ))}
        </div>
      </div>
      <div className="board__scan" aria-hidden="true" />
    </section>
  )
}
