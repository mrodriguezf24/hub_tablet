import { useEffect, useRef } from 'react'
import { sonar } from '../../core/sonidos.js'
import './FlipDigitos.css'

/**
 * Dígitos de tarjeta que giran (tema "flip"). Cada dígito recuerda el valor anterior y solo gira el que cambia.
 *
 * - Mitad de arriba fija con el valor NUEVO, mitad de abajo fija con el VIEJO.
 * - Una hoja de arriba (valor viejo) cae y una de abajo (valor nuevo) sube.
 * - Para repetir la animación en cambios seguidos se alternan dos keyframes idénticos (A y B).
 *
 * @param value  texto de dígitos, p. ej. "1458" (los caracteres no numéricos se pintan igual)
 * @param size   tamaño de la tarjeta (longitud CSS; la tarjeta mide 0.64em x 0.92em)
 * @param label  texto accesible; por defecto, el valor. Con '' se oculta a los lectores (lo describe el contenedor)
 *
 * Colores: --flip-card, --flip-card2, --flip-num y --flip-hinge (un nivel los cambia con --nivel-N-*).
 */
export default function FlipDigitos({ value, size = '8rem', label, gap = '0.625rem', className = '' }) {
  const prev = useRef([])
  // Cada cambio de cifra suena (con los sonidos de interfaz activados); la primera vez no
  const montado = useRef(false)
  useEffect(() => { if (montado.current) sonar('reloj-flip'); montado.current = true }, [value])
  const chars = [...String(value)]
  // El estado vive en un ref: render a render solo cambia lo que cambió (idempotente aunque React renderice dos veces)
  prev.current = chars.map((c, i) => {
    const o = prev.current[i]
    if (!o) return { c, p: c, n: 0 }
    return o.c === c ? o : { c, p: o.c, n: o.n + 1 }
  })

  return (
    <span
      className={'fd ' + className}
      style={{ fontSize: size, gap }}
      {...(label === '' ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label ?? String(value) })}
    >
      {prev.current.map((d, i) => {
        const nombre = d.n === 0 ? 'none' : d.n % 2 ? 'A' : 'B'
        return (
          <span key={i} className="fd__c" aria-hidden="true">
            <span className="fd__h fd__arriba"><span className="fd__n">{d.c}</span></span>
            <span className="fd__h fd__abajo"><span className="fd__n">{d.p}</span></span>
            <span className={'fd__h fd__arriba fd__cae fd__cae--' + nombre}><span className="fd__n">{d.p}</span></span>
            <span className={'fd__h fd__abajo fd__sube fd__sube--' + nombre}><span className="fd__n">{d.c}</span></span>
            <i className="fd__bisagra" />
          </span>
        )
      })}
    </span>
  )
}
