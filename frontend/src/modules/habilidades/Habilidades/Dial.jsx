import { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { NOMBRE_ESTADO, colocar, media, polar } from './arbol.js'

const RADIO = 28 // radio de un nodo (unidades del dial)
const ZOOM_ETIQUETAS = 0.75 // por debajo de este zoom solo se ve la rama, no el nombre de cada nodo

const limita = (v, a, b) => Math.max(a, Math.min(b, v))
const fmt = (n) => Math.round(n * 10) / 10

/** Parte un nombre en dos líneas como mucho. */
function lineas(nombre, max = 12) {
  const palabras = nombre.split(' ')
  const salida = ['']
  for (const p of palabras) {
    const actual = salida[salida.length - 1]
    if (!actual || (actual + ' ' + p).length <= max) salida[salida.length - 1] = actual ? actual + ' ' + p : p
    else salida.push(p)
  }
  if (salida.length > 2) { salida.length = 2; salida[1] = salida[1].slice(0, max - 1) + '…' }
  return salida.map((l) => (l.length > max + 2 ? l.slice(0, max) + '…' : l))
}

const arco = (r, a0, a1) => {
  const p = polar(r, a0)
  const q = polar(r, a1)
  return `M${fmt(p.x)} ${fmt(p.y)}A${fmt(r)} ${fmt(r)} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${fmt(q.x)} ${fmt(q.y)}`
}

/** El trazo de un prerrequisito, con el estilo de la rama del nodo que lo pide. */
function trazo(p, q, forma, cruce) {
  const a = `${fmt(p.x)} ${fmt(p.y)}`
  const b = `${fmt(q.x)} ${fmt(q.y)}`
  if (cruce || forma === 'visor' || Math.abs(p.a - q.a) < 0.001) return `M${a}L${b}`
  const rm = (p.r + q.r) / 2
  const sentido = q.a > p.a ? 1 : 0
  if (forma === 'hexagono') { // pista de circuito: radial, curva en el anillo intermedio, radial
    const m1 = polar(rm, p.a)
    const m2 = polar(rm, q.a)
    return `M${a}L${fmt(m1.x)} ${fmt(m1.y)}A${fmt(rm)} ${fmt(rm)} 0 0 ${sentido} ${fmt(m2.x)} ${fmt(m2.y)}L${b}`
  }
  if (forma === 'pastilla') { // arco concentrado en el anillo del prerrequisito, luego radial
    const m = polar(p.r, q.a)
    return `M${a}A${fmt(p.r)} ${fmt(p.r)} 0 0 ${sentido} ${fmt(m.x)} ${fmt(m.y)}L${b}`
  }
  const c1 = polar(rm, p.a)
  const c2 = polar(rm, q.a)
  return `M${a}C${fmt(c1.x)} ${fmt(c1.y)} ${fmt(c2.x)} ${fmt(c2.y)} ${b}`
}

/** El nombre va hacia fuera del dial, así no choca con los vecinos del mismo anillo. */
function Etiqueta({ nombre, a }) {
  const ls = lineas(nombre)
  const ux = Math.cos(a)
  const uy = Math.sin(a)
  const lado = Math.abs(ux) > 0.55
  const x = lado ? (ux > 0 ? 44 : -44) : 0
  const y = lado ? 4 - ((ls.length - 1) * 14) / 2 : uy > 0 ? 54 : -46 - (ls.length - 1) * 14
  return (
    <text className="hb-nombre" y={y} textAnchor={lado ? (ux > 0 ? 'start' : 'end') : 'middle'}>
      {ls.map((l, i) => <tspan key={i} x={x} dy={i ? 14 : 0}>{l}</tspan>)}
    </text>
  )
}

function Forma({ forma, id, estado, pct }) {
  const aro = estado === 'curso' && forma !== 'barra'
  return (
    <>
      {aro && (
        <>
          <circle className="hb-aro" r="38" />
          <circle className="hb-aro hb-aro--pct" r="38" pathLength="100" strokeDasharray={`${pct} 100`} transform="rotate(-90)" />
        </>
      )}
      {forma === 'hexagono' && <polygon className="hb-forma" points="28,0 14,24.2 -14,24.2 -28,0 -14,-24.2 14,-24.2" />}
      {forma === 'visor' && (
        <>
          <circle className="hb-forma" r="26" />
          <path className="hb-visor" d="M-36-24V-36H-24M24-36H36V-24M36 24V36H24M-24 36H-36V24" />
        </>
      )}
      {forma === 'pastilla' && <rect className="hb-forma" x="-34" y="-21" width="68" height="42" rx="21" />}
      {forma === 'barra' && (
        <>
          <rect className="hb-forma" x="-25" y="-25" width="50" height="50" rx="9" />
          {pct > 0 && (
            <>
              <clipPath id={`hb-c-${id}`}><rect x="-25" y="-25" width="50" height="50" rx="9" /></clipPath>
              <rect className="hb-relleno" x="-25" y={25 - (50 * pct) / 100} width="50" height={(50 * pct) / 100} clipPath={`url(#hb-c-${id})`} />
            </>
          )}
        </>
      )}
      {estado === 'dominada' && <path className="hb-marca" d="M-9 1L-3 8L10-7" />}
      {estado === 'curso' && <text className="hb-pct" y="1">{pct}</text>}
    </>
  )
}

/**
 * El dial: cada rama es un sector, la distancia al centro es el nivel. Se arrastra con un dedo y se acerca
 * con dos; tocar un nodo lo selecciona, tocar el nombre de una rama te acerca a ella y tocar el centro lo ve todo.
 */
export default function Dial({ nodos, ramas, estados, seleccionado, onSeleccionar, onRama, ref }) {
  const caja = useRef(null)
  const [tam, setTam] = useState({ w: 800, h: 600 })
  const [cam, setCam] = useState(null) // null = ver todo
  const [anima, setAnima] = useState(false)
  const L = useMemo(() => colocar(nodos, ramas), [nodos, ramas])

  useEffect(() => {
    const el = caja.current
    const ro = new ResizeObserver(() => setTam({ w: el.clientWidth || 800, h: el.clientHeight || 600 }))
    ro.observe(el)
    setTam({ w: el.clientWidth || 800, h: el.clientHeight || 600 })
    return () => ro.disconnect()
  }, [])

  const kTodo = Math.min(tam.w, tam.h) / (2 * (L.R + 45))
  const camara = cam ?? { x: 0, y: 0, k: kTodo }
  const camRef = useRef(camara)
  camRef.current = camara
  const ir = (c) => { setAnima(true); setCam(c) }
  const acerca = (f) => {
    const c = camRef.current
    const k = limita(c.k * f, kTodo * 0.6, kTodo * 6)
    ir({ x: (c.x * k) / c.k, y: (c.y * k) / c.k, k })
  }

  useImperativeHandle(ref, () => ({
    enfocar(id) {
      const s = L.sectores.find((x) => x.id === id)
      if (!s) { setAnima(true); setCam(null); return }
      const alcance = s.maxR + 50
      const k = Math.min(1.4, Math.min(tam.w, tam.h) / (alcance * 1.45))
      const p = polar(alcance * 0.5, s.centro)
      ir({ x: -p.x * k, y: -p.y * k, k })
    },
  }))

  // Gestos
  const punteros = useRef(new Map())
  const gesto = useRef(null)
  const centroDe = (e) => {
    const r = caja.current.getBoundingClientRect()
    return { x: e.clientX - r.left - tam.w / 2, y: e.clientY - r.top - tam.h / 2 }
  }
  const alBajar = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    caja.current.setPointerCapture(e.pointerId)
    punteros.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    setAnima(false)
    const c = camRef.current
    if (punteros.current.size === 1) {
      gesto.current = { tipo: 'pan', sx: e.clientX, sy: e.clientY, c0: c, movido: false, objetivo: e.target.closest?.('[data-nodo],[data-rama],[data-centro]') ?? null }
    } else if (punteros.current.size === 2) {
      const [a, b] = [...punteros.current.values()]
      const d0 = Math.hypot(a.x - b.x, a.y - b.y) || 1
      const r = caja.current.getBoundingClientRect()
      const mx = (a.x + b.x) / 2 - r.left - tam.w / 2
      const my = (a.y + b.y) / 2 - r.top - tam.h / 2
      gesto.current = { tipo: 'pinch', d0, c0: c, mx, my, movido: true }
    }
  }
  const alMover = (e) => {
    if (!punteros.current.has(e.pointerId)) return
    punteros.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const g = gesto.current
    if (!g) return
    if (g.tipo === 'pan') {
      const dx = e.clientX - g.sx
      const dy = e.clientY - g.sy
      if (!g.movido && Math.hypot(dx, dy) > 7) g.movido = true
      if (g.movido) setCam({ ...g.c0, x: g.c0.x + dx, y: g.c0.y + dy })
    } else if (g.tipo === 'pinch' && punteros.current.size >= 2) {
      const [a, b] = [...punteros.current.values()]
      const d = Math.hypot(a.x - b.x, a.y - b.y) || 1
      const k = limita(g.c0.k * (d / g.d0), kTodo * 0.6, kTodo * 6)
      const r = caja.current.getBoundingClientRect()
      const mx = (a.x + b.x) / 2 - r.left - tam.w / 2
      const my = (a.y + b.y) / 2 - r.top - tam.h / 2
      // El punto del dial que estaba bajo los dedos sigue bajo los dedos
      const wx = (g.mx - g.c0.x) / g.c0.k
      const wy = (g.my - g.c0.y) / g.c0.k
      setCam({ x: mx - wx * k, y: my - wy * k, k })
    }
  }
  const alSoltar = (e) => {
    const g = gesto.current
    punteros.current.delete(e.pointerId)
    if (g?.tipo === 'pan' && !g.movido && g.objetivo && e.type === 'pointerup') activar(g.objetivo)
    gesto.current = null
  }
  const activar = (el) => {
    if (el.dataset.nodo) onSeleccionar(el.dataset.nodo)
    else if (el.dataset.rama) onRama(el.dataset.rama)
    else { onSeleccionar(null); ir(null); onRama(null) }
  }
  const alTeclear = (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activar(e.currentTarget) }
  }

  useEffect(() => {
    const el = caja.current
    const rueda = (e) => {
      e.preventDefault()
      const c = camRef.current
      const k = limita(c.k * Math.exp(-e.deltaY * 0.0015), kTodo * 0.6, kTodo * 6)
      const r = el.getBoundingClientRect()
      const mx = e.clientX - r.left - tam.w / 2
      const my = e.clientY - r.top - tam.h / 2
      setAnima(false)
      setCam({ x: mx - ((mx - c.x) / c.k) * k, y: my - ((my - c.y) / c.k) * k, k })
    }
    el.addEventListener('wheel', rueda, { passive: false })
    return () => el.removeEventListener('wheel', rueda)
  }, [kTodo, tam.w, tam.h])

  const total = media(L.visibles, estados)
  const dominadas = L.visibles.filter((n) => estados.get(n.id)?.estado === 'dominada').length
  const formaDe = Object.fromEntries(ramas.map((r) => [r.id, r.forma]))
  const verEtiquetas = camara.k >= ZOOM_ETIQUETAS

  const aristas = []
  for (const n of L.visibles) {
    const q = L.pos.get(n.id)
    for (const id of n.requiere) {
      const p = L.pos.get(id)
      if (!p) continue
      const padre = nodos.find((x) => x.id === id)
      const cruce = padre.rama !== n.rama
      const activa = estados.get(id)?.estado === 'dominada'
      aristas.push(
        <path key={`${id}>${n.id}`} className={`hb-arista hb-arista--${formaDe[n.rama]} ${activa ? 'is-activa' : ''} ${cruce ? 'is-cruce' : ''}`} d={trazo(p, q, formaDe[n.rama], cruce)} />,
      )
    }
  }

  return (
    <div
      ref={caja}
      className="hb-dial"
      data-sin-deslizar
      onPointerDown={alBajar}
      onPointerMove={alMover}
      onPointerUp={alSoltar}
      onPointerCancel={alSoltar}
    >
      <svg className="hb-dial__svg" width={tam.w} height={tam.h} role="group" aria-label="Árbol de habilidades">
        <g className={'hb-cam' + (anima ? ' is-anima' : '')} style={{ transform: `translate(${fmt(tam.w / 2 + camara.x)}px, ${fmt(tam.h / 2 + camara.y)}px) scale(${camara.k})` }}>
          {L.radios.map((r) => <circle key={r} className="hb-anillo" r={r} />)}

          {L.sectores.map((s) => {
            const p = polar(L.R * 0.56, s.centro)
            const a = polar(110, s.a0)
            const b = polar(L.R + 6, s.a0)
            return (
              <g key={s.id}>
                <line className="hb-divisor" x1={fmt(a.x)} y1={fmt(a.y)} x2={fmt(b.x)} y2={fmt(b.y)} />
                <text className="hb-kanji" x={fmt(p.x)} y={fmt(p.y)} fontSize={L.R * 0.26}>{s.jp}</text>
                {s.forma === 'hexagono' && (
                  <>
                    <path className="hb-peligro hb-peligro--a" d={arco(s.maxR + 115, s.a0 + 0.1, s.a1 - 0.1)} />
                    <path className="hb-peligro hb-peligro--b" d={arco(s.maxR + 115, s.a0 + 0.1, s.a1 - 0.1)} />
                  </>
                )}
              </g>
            )
          })}

          {aristas}

          {L.visibles.map((n) => {
            const p = L.pos.get(n.id)
            const e = estados.get(n.id) ?? { estado: 'disponible', pct: 0 }
            const forma = formaDe[n.rama]
            const sel = seleccionado === n.id
            return (
              <g
                key={n.id}
                className={`hb-nodo hb-nodo--${e.estado} hb-nodo--${forma}${sel ? ' is-sel' : ''}`}
                transform={`translate(${fmt(p.x)} ${fmt(p.y)})`}
                data-nodo={n.id}
                role="button"
                tabIndex={0}
                aria-label={`${n.nombre}: ${NOMBRE_ESTADO[e.estado].toLowerCase()}, ${e.pct}%`}
                aria-pressed={sel}
                onKeyDown={alTeclear}
              >
                <circle className="hb-toque" r={RADIO + 18} />
                <g className="hb-glifo"><Forma forma={forma} id={n.id} estado={e.estado} pct={e.pct} /></g>
                {sel && <circle className="hb-seleccion" r="47" />}
                {(verEtiquetas || sel) && (
                  <Etiqueta nombre={n.nombre} a={p.a} />
                )}
              </g>
            )
          })}

          <g className="hb-centro" data-centro role="button" tabIndex={0} aria-label={`Todo el árbol: ${total}%. Ver todo`} onKeyDown={alTeclear}>
            <circle className="hb-centro__fondo" r="84" />
            <circle className="hb-aro" r="74" />
            <circle className="hb-aro hb-aro--pct" r="74" pathLength="100" strokeDasharray={`${total} 100`} transform="rotate(-90)" />
            <text className="hb-centro__pct" y="-4">{total}<tspan className="hb-centro__signo">%</tspan></text>
            <text className="hb-centro__txt" y="34">{dominadas} de {L.visibles.length}</text>
          </g>

          {L.sectores.map((s) => {
            const p = polar(L.R + 50, s.centro)
            const delante = p.x >= 0
            const propios = L.visibles.filter((n) => n.rama === s.id)
            return (
              <g key={s.id} className="hb-rama" data-rama={s.id} role="button" tabIndex={0} aria-label={`${s.label}: ${media(propios, estados)}%. Acercar`} onKeyDown={alTeclear}>
                <rect x={delante ? p.x - 10 / camara.k : p.x - 260 / camara.k} y={p.y - 34 / camara.k} width={270 / camara.k} height={64 / camara.k} fill="transparent" />
                <text className="hb-rama__nombre" x={fmt(p.x)} y={fmt(p.y - 6 / camara.k)} fontSize={17 / camara.k} textAnchor={delante ? 'start' : 'end'}>{s.label}</text>
                <text className="hb-rama__pct" x={fmt(p.x)} y={fmt(p.y + 16 / camara.k)} fontSize={12.5 / camara.k} textAnchor={delante ? 'start' : 'end'}>{media(propios, estados)}% · {propios.length} habilidades</text>
              </g>
            )
          })}
        </g>
      </svg>

      <div className="hb-zoom" onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" className="hb-zoom__b" onClick={() => acerca(1.4)} aria-label="Acercar">+</button>
        <button type="button" className="hb-zoom__b" onClick={() => acerca(1 / 1.4)} aria-label="Alejar">−</button>
        <button type="button" className="hb-zoom__b hb-zoom__b--todo" onClick={() => { ir(null); onRama(null) }} aria-label="Ver todo el árbol">Todo</button>
      </div>
    </div>
  )
}
