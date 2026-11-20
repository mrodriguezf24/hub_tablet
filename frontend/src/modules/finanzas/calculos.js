import { MESES, fechaCorta } from '../../core/fechas.js'

/*
 * Cálculos de Finanzas: funciones puras (reciben "hoy"), sin reloj ni red, para poder probarlas con fechas inventadas.
 * Todos los importes son CENTAVOS enteros (pesos mexicanos).
 */

const DIA = 86400000
const formato = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' })

/** 123450 → "$1,234.50"; negativos con el signo delante: "-$1,234.50". */
export const dinero = (centavos) => formato.format(centavos / 100)

/** Pesos y centavos por separado, para las cifras de siete segmentos: 123450 → { pesos: '1234', cent: '50' }. */
export const partes = (centavos) => {
  const c = Math.abs(Math.round(centavos))
  return { pesos: String(Math.floor(c / 100)), cent: String(c % 100).padStart(2, '0') }
}

/** Lo que escribió el teclado ("12.5", "12.", ".5") a centavos. Vacío = 0. */
export function aCentavos(texto) {
  if (!texto) return 0
  const [p = '', c = ''] = texto.split('.')
  return (Number(p || '0') * 100) + Number((c + '00').slice(0, 2))
}

/** Centavos al texto que edita el teclado: 12050 → "120.5", 12000 → "120", 0 → "". */
export function aTexto(centavos) {
  if (!centavos) return ''
  return centavos % 100 === 0 ? String(centavos / 100) : (centavos / 100).toFixed(2).replace(/0$/, '')
}

const MAX_ENTEROS = 8 // hasta 99 999 999 pesos: coincide con el tope del backend
/** Aplica una tecla ('0'-'9', '.', 'borrar') al texto del importe. Devuelve el texto nuevo (o el mismo si la tecla no cabe). */
export function teclear(texto, tecla) {
  if (tecla === 'borrar') return texto.slice(0, -1)
  if (tecla === '.') return texto.includes('.') ? texto : (texto || '0') + '.'
  if (!/^\d$/.test(tecla)) return texto
  const [p, c] = texto.split('.')
  if (texto.includes('.')) return c.length >= 2 ? texto : texto + tecla
  if (p === '0') return tecla // sin ceros a la izquierda
  return p.length >= MAX_ENTEROS ? texto : texto + tecla
}

/** Lo que se muestra mientras se escribe: "1234." → "$1,234." (conserva el punto y los decimales a medias). */
export function enPantalla(texto) {
  const [p = '0', c] = (texto || '0').split('.')
  const entero = Number(p || '0').toLocaleString('es-MX')
  return `$${entero}${texto.includes('.') ? '.' + (c ?? '') : ''}`
}

// --- Meses ("2026-11") ---
export const mesDe = (isoDia) => isoDia.slice(0, 7)
export function moverMes(mes, delta) {
  const t = Number(mes.slice(0, 4)) * 12 + (Number(mes.slice(5)) - 1) + delta
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`
}
export const nombreMes = (mes) => `${MESES[Number(mes.slice(5)) - 1]} de ${mes.slice(0, 4)}`
export const nombreMesCorto = (mes) => MESES[Number(mes.slice(5)) - 1]

// --- Niveles (los mismos cuatro del hub y de Rutinas: reposo, aviso, urgente, crítico) ---
export const nivelDe = (fraccion) => (fraccion >= 1 ? 3 : fraccion >= 0.85 ? 2 : fraccion >= 0.6 ? 1 : 0)

/** Cuánto del presupuesto se ha gastado. null si la categoría no tiene presupuesto. */
export function progresoPresupuesto(gastado, presupuesto) {
  if (!presupuesto) return null
  const fraccion = gastado / presupuesto
  return { fraccion, nivel: nivelDe(fraccion), pct: Math.round(fraccion * 100), restante: presupuesto - gastado, excedido: gastado > presupuesto }
}

/** Avance de una meta de ahorro (la barra nunca pasa del 100 %). */
export function progresoMeta(aportado, objetivo) {
  const fraccion = objetivo > 0 ? aportado / objetivo : 0
  return { fraccion: Math.min(1, fraccion), pct: Math.floor(Math.min(1, fraccion) * 100), lograda: aportado >= objetivo, falta: Math.max(0, objetivo - aportado) }
}

/** Cambio respecto al mes anterior en %, o null si no hay base para comparar. */
export function variacion(actual, anterior) {
  if (!anterior) return null
  return Math.round(((actual - anterior) / anterior) * 100)
}

/**
 * Estado de un pago fijo (cada mes, el día `dia`; en meses más cortos cae el último día).
 * `fijo.pagado` es la fecha en que se registró el pago de ESTE mes, o null.
 *  - Pagado: calma (reposo), y la barra avanza hacia el cargo del mes siguiente.
 *  - Sin pagar: la barra va del cargo anterior al de este mes; vence pasado el día (no el mismo día).
 */
export function estadoFijo(fijo, hoyISO) {
  const [a, m, d] = hoyISO.split('-').map(Number)
  const hoy = new Date(a, m - 1, d)
  const vence = (anio, mes0) => new Date(anio, mes0, Math.min(fijo.dia, new Date(anio, mes0 + 1, 0).getDate()))
  const esta = vence(a, m - 1)

  if (fijo.pagado) {
    const sig = vence(a, m)
    const fraccion = Math.min(1, Math.max(0, (hoy - esta) / (sig - esta)))
    return { estado: 'pagado', pagado: true, vencida: false, fraccion, nivel: 0, vence: sig, dias: Math.round((sig - hoy) / DIA), texto: `Pagado · próximo el ${fechaCorta(sig)}` }
  }

  const prev = vence(a, m - 2)
  const dias = Math.round((esta - hoy) / DIA)
  const vencida = hoy > esta
  let fraccion = Math.max(0, (hoy - prev) / (esta - prev))
  // Lo crítico (y el color de contraste) es solo para lo ya vencido: el mismo día del cobro, todavía urgente
  fraccion = vencida ? Math.max(1, fraccion) : Math.min(0.99, fraccion)
  const atraso = -dias
  const texto = vencida
    ? atraso === 1 ? 'Venció ayer' : `Venció hace ${atraso} días`
    : dias === 0 ? 'Vence hoy' : dias === 1 ? 'Vence mañana' : `Vence el ${fechaCorta(esta)} · faltan ${dias} días`
  return { estado: vencida ? 'vencido' : 'pendiente', pagado: false, vencida, fraccion, nivel: nivelDe(fraccion), vence: esta, dias, texto }
}
