import './Panel.css'

/** Marco del hub: borde de tema, franja de peligro opcional y tornillos en las esquinas. */
export default function Panel({ hazard = false, screws = true, className = '', children, ...resto }) {
  return (
    <section className={'panel' + (className ? ' ' + className : '')} {...resto}>
      {hazard && <div className="panel__hazard" aria-hidden="true" />}
      {children}
      {screws && ['tl', 'tr', 'bl', 'br'].map((p) => <i key={p} className={'panel__screw panel__screw--' + p} aria-hidden="true" />)}
    </section>
  )
}
