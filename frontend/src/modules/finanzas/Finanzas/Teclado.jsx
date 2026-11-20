/**
 * Teclado numérico en pantalla (para el PIN y los importes): así no sale el teclado del sistema, que taparía
 * media pantalla. Las teclas de los extremos de la última fila las decide quien lo usa.
 *
 * izq / der: { id, etiqueta, icono?, primaria?, deshabilitada? } o null. Cada pulsación llama a onTecla(id):
 * '0'-'9' para los números y el id que se haya puesto en izq / der ('.', 'borrar', 'enviar'…).
 */
const NUMEROS = ['1', '2', '3', '4', '5', '6', '7', '8', '9']

export const ICONOS_TECLADO = {
  borrar: (
    <svg viewBox="0 0 24 24" width="1.5rem" height="1.5rem" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7 6-7z" />
      <path d="M13 10l4 4M17 10l-4 4" />
    </svg>
  ),
  entrar: (
    <svg viewBox="0 0 24 24" width="1.5rem" height="1.5rem" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  ),
}

function Tecla({ id, etiqueta, icono, primaria, deshabilitada, onTecla }) {
  return (
    <button
      type="button"
      className={'fz__tecla' + (primaria ? ' fz__tecla--pri' : '') + (icono ? ' fz__tecla--icono' : '')}
      disabled={deshabilitada}
      aria-label={icono ? etiqueta : undefined}
      onClick={() => onTecla(id)}
    >
      {icono ?? etiqueta}
    </button>
  )
}

export default function Teclado({ onTecla, izq = null, der = null, deshabilitado = false }) {
  return (
    <div className="fz__teclado" role="group" aria-label="Teclado numérico">
      {NUMEROS.map((n) => <Tecla key={n} id={n} etiqueta={n} deshabilitada={deshabilitado} onTecla={onTecla} />)}
      {izq ? <Tecla {...izq} deshabilitada={deshabilitado || izq.deshabilitada} onTecla={onTecla} /> : <span />}
      <Tecla id="0" etiqueta="0" deshabilitada={deshabilitado} onTecla={onTecla} />
      {der ? <Tecla {...der} deshabilitada={deshabilitado || der.deshabilitada} onTecla={onTecla} /> : <span />}
    </div>
  )
}
