import { memo } from 'react'
import './SegmentDisplay.css'

/*
 * Siete segmentos en SVG con los segmentos apagados visibles.
 * Geometría extraída de las maquetas (design/propuestas): barras hexagonales
 * con extremos en punta, dígitos inclinados con --seg-skew.
 *
 * Todo se dibuja en una cuadrícula de altura 100; el tamaño real lo da `size`
 * (cualquier longitud CSS: "10.625rem", "clamp(...)"), así escala con rem.
 */

const H = 100
const W = 64          // ancho de un dígito
const T = 13          // grosor de barra
const C = T / 2       // chaflán
const G = 1.85        // hueco entre segmentos
const MID = H / 2
const COLON_W = 18.1
const DOT_W = 14.1
const SQ = 12.3       // lado de los puntos de ":" y "."

const pts = (arr) => arr.map(([x, y]) => `${+x.toFixed(2)},${+y.toFixed(2)}`).join(' ')
const hbar = (cy) => {
  const x0 = C + G
  const x1 = W - C - G
  return pts([[x0, cy], [x0 + C, cy - C], [x1 - C, cy - C], [x1, cy], [x1 - C, cy + C], [x0 + C, cy + C]])
}
const vbar = (cx, y0, y1) =>
  pts([[cx, y0], [cx + C, y0 + C], [cx + C, y1 - C], [cx, y1], [cx - C, y1 - C], [cx - C, y0 + C]])

const UP = [C + G, MID - G]
const LO = [MID + G, H - C - G]
// a arriba, b arriba-derecha, c abajo-derecha, d abajo, e abajo-izquierda, f arriba-izquierda, g centro
const SEGS = {
  a: hbar(C),
  b: vbar(W - C, ...UP),
  c: vbar(W - C, ...LO),
  d: hbar(H - C),
  e: vbar(C, ...LO),
  f: vbar(C, ...UP),
  g: hbar(MID),
}
const ORDEN = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
const DIGITOS = {
  0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg',
  5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg',
  '-': 'g', ' ': '',
}

function Caracter({ ch, ghost }) {
  const claseSeg = (on) => 'sd__seg' + (on ? ' is-on' : '')
  if (ch === ':') {
    return (
      <svg className="sd__ch" style={{ '--w': COLON_W / H }} viewBox={`0 0 ${COLON_W} ${H}`} aria-hidden="true">
        {[0.32, 0.68].map((y) => (
          <rect key={y} className={claseSeg(true)} x={(COLON_W - SQ) / 2} y={H * y - SQ / 2} width={SQ} height={SQ} />
        ))}
      </svg>
    )
  }
  if (ch === '.') {
    return (
      <svg className="sd__ch" style={{ '--w': DOT_W / H }} viewBox={`0 0 ${DOT_W} ${H}`} aria-hidden="true">
        <rect className={claseSeg(true)} x={(DOT_W - SQ) / 2} y={H - SQ} width={SQ} height={SQ} />
      </svg>
    )
  }
  const encendidos = DIGITOS[ch] ?? ''
  return (
    <svg className="sd__ch sd__ch--digito" style={{ '--w': W / H }} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      {ORDEN.map((s) => {
        const on = encendidos.includes(s)
        if (ghost && !on) return null
        return <polygon key={s} className={claseSeg(on)} points={SEGS[s]} />
      })}
    </svg>
  )
}

function Capa({ value, ghost, className }) {
  return (
    <div className={'sd__layer ' + className} aria-hidden="true">
      {[...value].map((ch, i) => <Caracter key={i} ch={ch} ghost={ghost} />)}
    </div>
  )
}

/**
 * @param value  texto a mostrar: dígitos, ':', '.', '-' y ' ' (dígito apagado)
 * @param size   altura de los dígitos (longitud CSS), por defecto 10rem
 * @param split  true = efecto de color partido (--split-a / --split-b)
 * @param on/off colores CSS (por defecto --seg-on / --seg-off)
 * @param gap    separación entre dígitos como fracción de la altura
 * @param glow   true = halo con el color encendido
 * @param label  texto accesible (aria-label); por defecto, el propio valor
 *
 * `data-valor` deja que un tema (flip) pinte la cifra como texto en lugar de siete segmentos.
 */
function SegmentDisplay({ value, size = '10rem', split = false, on, off, gap = 0.08, glow = false, label, className = '' }) {
  const estilo = { '--sd-h': size, '--sd-gap': gap }
  if (on) estilo['--sd-on'] = on
  if (off) estilo['--sd-off'] = off
  return (
    <div
      className={'sd' + (glow ? ' sd--glow' : '') + (className ? ' ' + className : '')}
      style={estilo}
      role="img"
      aria-label={label ?? String(value)}
      data-valor={value}
    >
      {split && <Capa value={value} ghost className="sd__layer--a" />}
      {split && <Capa value={value} ghost className="sd__layer--b" />}
      <Capa value={value} className="sd__layer--main" />
    </div>
  )
}

export default memo(SegmentDisplay)
