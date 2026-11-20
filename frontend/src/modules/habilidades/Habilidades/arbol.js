/** Lógica pura del árbol: estados, porcentajes y la colocación radial de los nodos. */

export const TIPOS = [
  { id: 'curso', label: 'Curso' },
  { id: 'libro', label: 'Libro' },
  { id: 'practica', label: 'Práctica' },
  { id: 'proyecto', label: 'Proyecto' },
]
export const ESTADOS_RECURSO = [
  { id: 'planeado', label: 'Planeado' },
  { id: 'curso', label: 'En curso' },
  { id: 'hecho', label: 'Hecho' },
]
export const NOMBRE_ESTADO = { bloqueada: 'Bloqueada', disponible: 'Disponible', curso: 'En curso', dominada: 'Dominada' }

export function pctRecurso(r) {
  if (r.estado === 'hecho') return 100
  if (r.estado === 'curso' && r.total > 0) return Math.round((r.hecho / r.total) * 100)
  return 0
}

/**
 * Estado y porcentaje de cada nodo.
 * Dominada > en curso (algún recurso empezado) > bloqueada (falta un prerrequisito) > disponible.
 */
export function derivar(nodos) {
  const porId = new Map(nodos.map((n) => [n.id, n]))
  const salida = new Map()
  for (const n of nodos) {
    const recursos = n.recursos ?? []
    const pct = n.dominada ? 100 : recursos.length ? Math.round(recursos.reduce((s, r) => s + pctRecurso(r), 0) / recursos.length) : 0
    const empezado = recursos.some((r) => r.estado !== 'planeado')
    const bloqueada = n.requiere.some((id) => porId.has(id) && !porId.get(id).dominada)
    const estado = n.dominada ? 'dominada' : empezado ? 'curso' : bloqueada ? 'bloqueada' : 'disponible'
    salida.set(n.id, { estado, pct })
  }
  return salida
}

/** Porcentaje medio de una lista de nodos. */
export function media(nodos, estados) {
  return nodos.length ? Math.round(nodos.reduce((s, n) => s + (estados.get(n.id)?.pct ?? 0), 0) / nodos.length) : 0
}

const SEP = 84 // separación mínima entre centros de nodos vecinos
const R0 = 150 // radio del primer nivel
const PASO = 105 // distancia entre niveles
const HUECO = 0.1 // margen angular (rad) entre sectores

export const polar = (r, a) => ({ x: r * Math.cos(a), y: r * Math.sin(a) })

/**
 * Coloca los nodos en un dial: cada rama ocupa un sector, el nivel (cuántos prerrequisitos hay detrás)
 * da la distancia al centro y, dentro del sector, los nodos se ordenan según sus prerrequisitos.
 */
export function colocar(nodos, ramas) {
  const ids = new Set(ramas.map((r) => r.id))
  const visibles = nodos.filter((n) => ids.has(n.rama))
  const vis = new Map(visibles.map((n) => [n.id, n]))

  const nivel = new Map()
  const calc = (n, ruta = new Set()) => {
    if (nivel.has(n.id)) return nivel.get(n.id)
    if (ruta.has(n.id)) return 0 // protección ante datos con un ciclo
    ruta.add(n.id)
    const previos = n.requiere.filter((id) => vis.has(id))
    const t = previos.length ? 1 + Math.max(...previos.map((id) => calc(vis.get(id), ruta))) : 0
    ruta.delete(n.id)
    nivel.set(n.id, t)
    return t
  }
  visibles.forEach((n) => calc(n))
  const niveles = visibles.length ? Math.max(...nivel.values()) + 1 : 1

  const ancho = (Math.PI * 2) / ramas.length
  const semi = ancho / 2 - HUECO
  const sectores = ramas.map((r, i) => {
    const centro = -Math.PI / 2 + (i + 0.5) * ancho
    return { ...r, a0: centro - ancho / 2, a1: centro + ancho / 2, centro }
  })

  // Cuántos nodos hay en cada rama y nivel → el radio mínimo para que quepan
  const grupos = new Map()
  for (const n of visibles) {
    const k = `${n.rama}|${nivel.get(n.id)}`
    if (!grupos.has(k)) grupos.set(k, [])
    grupos.get(k).push(n)
  }
  const radios = []
  for (let t = 0; t < niveles; t++) {
    const mayor = Math.max(1, ...sectores.map((s) => grupos.get(`${s.id}|${t}`)?.length ?? 0))
    const necesario = ((mayor - 1) * SEP + 70) / (2 * semi)
    radios.push(Math.max(t === 0 ? R0 : radios[t - 1] + PASO, necesario))
  }

  const pos = new Map()
  for (let t = 0; t < niveles; t++) {
    for (const s of sectores) {
      const lista = grupos.get(`${s.id}|${t}`)
      if (!lista) continue
      const deseado = (n) => {
        const a = n.requiere.filter((id) => pos.has(id) && vis.get(id).rama === s.id).map((id) => pos.get(id).a)
        return a.length ? a.reduce((x, y) => x + y, 0) / a.length : s.centro
      }
      const orden = lista.map((n) => ({ n, d: deseado(n) })).sort((x, y) => x.d - y.d)
      const r = radios[t]
      const k = orden.length
      const paso = k > 1 ? Math.min(SEP / r, (2 * semi) / (k - 1)) : 0
      const w = paso * (k - 1)
      const media = orden.reduce((x, o) => x + o.d, 0) / k
      const holgura = Math.max(0, semi - w / 2)
      const centro = s.centro + Math.max(-holgura, Math.min(holgura, media - s.centro))
      orden.forEach(({ n }, i) => {
        const a = centro - w / 2 + i * paso
        pos.set(n.id, { ...polar(r, a), r, a, nivel: t })
      })
    }
  }
  // Hasta dónde llega cada rama (para acercar la cámara y para el borde del sector)
  for (const s of sectores) {
    const propios = visibles.filter((n) => n.rama === s.id).map((n) => pos.get(n.id).r)
    s.maxR = propios.length ? Math.max(...propios) : R0
  }
  return { pos, sectores, radios, R: radios[radios.length - 1] + 75, visibles }
}
