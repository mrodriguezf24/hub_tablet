import { MESES, fechaCorta } from '../../core/fechas.js'

/*
 * Cálculo del estado de una rutina: cuánto del ciclo ha pasado, cuándo vence y cuál es tu ritmo real.
 * Son funciones puras (reciben el instante "ahora"): se prueban con fechas inventadas y no dependen del reloj.
 *
 * rutina = { regla: { tipo: 'dias', cada } | { tipo: 'usos', cada } | { tipo: 'fecha', mes, dia },
 *            hora: 'HH:MM', creada, ultima, usos, historial: [{ cuando, usos, previa }] }
 */

const DIA = 86400000
const UMBRAL_AVISO = 0.6 // desde aquí del ciclo: AVISO
const UMBRAL_URGENTE = 0.85 // desde aquí: URGENTE; al llegar al 100 %: CRÍTICO (vencida)
const MIN_VECES = 3 // veces hechas necesarias para hablar de "ritmo real"

const dos = (n) => String(n).padStart(2, '0')
const inicioDia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const diasCalendario = (a, b) => Math.round((inicioDia(b) - inicioDia(a)) / DIA) // robusto al cambio de hora
const conHora = (d, hora) => {
  const [h, m] = hora.split(':').map(Number)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m, 0, 0)
}
const mediana = (xs) => {
  const s = [...xs].sort((a, b) => a - b)
  const i = Math.floor(s.length / 2)
  return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2
}
const num = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(1).replace('.', ','))

/** Instante de la fecha anual `mes/día` de un año, a la hora dada (el 29 de febrero cae el 28 si el año no es bisiesto). */
function ocurrencia(anio, regla, hora) {
  const dia = Math.min(regla.dia, new Date(anio, regla.mes, 0).getDate())
  return conHora(new Date(anio, regla.mes - 1, dia), hora)
}

/** Última ocurrencia anual que ya pasó (<= instante) y la siguiente (> instante). */
function ocurrenciasAlrededor(instante, regla, hora) {
  const y = instante.getFullYear()
  const todas = [y - 1, y, y + 1].map((a) => ocurrencia(a, regla, hora))
  return { anterior: [...todas].reverse().find((o) => o <= instante), siguiente: todas.find((o) => o > instante) }
}

const nivelDe = (fraccion) => (fraccion >= 1 ? 3 : fraccion >= UMBRAL_URGENTE ? 2 : fraccion >= UMBRAL_AVISO ? 1 : 0)

function hace(desde, ahora) {
  const n = diasCalendario(desde, ahora)
  return n <= 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${n} días`
}

function textoRegla(regla) {
  if (regla.tipo === 'dias') return regla.cada === 1 ? 'Cada día' : `Cada ${regla.cada} días`
  if (regla.tipo === 'usos') return regla.cada === 1 ? 'Cada uso' : `Cada ${regla.cada} usos`
  return `Cada año el ${regla.dia} de ${MESES[regla.mes - 1]}`
}

function textoVence(vence, vencida, ahora, hora) {
  if (vencida) {
    const n = Math.floor((ahora - vence) / DIA)
    return n === 0 ? `Venció hoy a las ${hora}` : n === 1 ? 'Venció ayer' : `Venció hace ${n} días`
  }
  const n = diasCalendario(ahora, vence)
  return n === 0 ? `Vence hoy a las ${hora}` : n === 1 ? `Vence mañana a las ${hora}` : `Vence el ${fechaCorta(vence)}`
}

/** Estado actual de una rutina. */
export function estadoDe(r, ahora = new Date()) {
  const { regla } = r
  const hora = r.hora || '09:00'
  const base = {
    tipo: regla.tipo,
    reglaTexto: textoRegla(regla),
    ultimaTexto: r.ultima ? `Hecha ${hace(new Date(r.ultima), ahora)}` : 'Aún sin hacer',
  }

  if (regla.tipo === 'usos') {
    const usos = r.usos ?? 0
    const fraccion = usos / regla.cada
    const vencida = usos >= regla.cada
    const faltan = regla.cada - usos
    return {
      ...base,
      fraccion,
      nivel: nivelDe(fraccion),
      vencida,
      valor: vencida ? -(usos - regla.cada) || 0 : faltan,
      unidad: 'usos',
      vence: null,
      inicio: new Date(r.ultima || r.creada),
      texto: vencida
        ? usos > regla.cada ? `Te pasaste ${usos - regla.cada} ${usos - regla.cada === 1 ? 'uso' : 'usos'}` : `Toca ya (${usos} de ${regla.cada} usos)`
        : `Faltan ${faltan} ${faltan === 1 ? 'uso' : 'usos'} (${usos} de ${regla.cada})`,
    }
  }

  // Los ciclos por tiempo: de `inicio` (la última vez, o cuando la creaste) a `vence`
  let inicio = new Date(r.ultima || r.creada)
  let vence
  if (regla.tipo === 'dias') {
    vence = conHora(new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + regla.cada), hora)
  } else {
    const { anterior, siguiente } = ocurrenciasAlrededor(ahora, regla, hora)
    // Si desde la última ocurrencia no se ha hecho (ni se creó después), esa fecha se pasó: está vencida
    vence = inicio < anterior ? anterior : siguiente
  }

  const vencida = ahora >= vence
  const span = vence - inicio
  let fraccion = span > 0 ? Math.max(0, (ahora - inicio) / span) : vencida ? 1 : 0
  if (vencida) fraccion = Math.max(fraccion, 1)
  const retraso = vencida ? Math.floor((ahora - vence) / DIA) : 0

  return {
    ...base,
    fraccion,
    nivel: nivelDe(fraccion),
    vencida,
    valor: vencida ? -retraso || 0 : diasCalendario(ahora, vence),
    unidad: 'd',
    vence,
    inicio,
    texto: textoVence(vence, vencida, ahora, hora),
  }
}

/**
 * Tu ritmo real, a partir de las últimas veces que la marcaste (hacen falta al menos 3).
 * Devuelve null si aún no hay datos. `sugerencia` es el valor al que podrías ajustar la regla; `marca`, la
 * posición (0..1) de la barra donde sueles hacerla, si cae antes del final.
 */
export function ritmoDe(r, estado) {
  const h = (r.historial ?? []).slice(-6)
  if (h.length < MIN_VECES) return null
  const { regla } = r
  const veces = h.length

  if (regla.tipo === 'dias') {
    const t = h.map((x) => new Date(x.cuando).getTime())
    const m = mediana(t.slice(1).map((x, i) => (x - t[i]) / DIA))
    const entero = Math.max(1, Math.round(m))
    const lejos = Math.abs(m - regla.cada) / regla.cada >= 0.15 && Math.abs(entero - regla.cada) >= 1
    return {
      veces,
      texto: `Tu ritmo real: cada ${num(Math.round(m * 10) / 10)} d`,
      normal: estado.inicio ? new Date(estado.inicio.getTime() + m * DIA) : null,
      sugerencia: lejos ? entero : null,
      marca: m < regla.cada ? m / regla.cada : null,
    }
  }

  if (regla.tipo === 'usos') {
    const m = mediana(h.map((x) => x.usos ?? 0))
    const entero = Math.max(1, Math.round(m))
    const lejos = Math.abs(m - regla.cada) / regla.cada >= 0.15 && Math.abs(entero - regla.cada) >= 1
    return {
      veces,
      texto: `Sueles hacerla a los ${num(Math.round(m * 10) / 10)} usos`,
      normal: null,
      sugerencia: lejos ? entero : null,
      marca: m < regla.cada ? m / regla.cada : null,
    }
  }

  // Fecha anual: cuánto tardas, de media, en hacerla después de la fecha
  const hora = r.hora || '09:00'
  const atrasos = h.map((x) => {
    const c = new Date(x.cuando)
    return (c - ocurrenciasAlrededor(c, regla, hora).anterior) / DIA
  })
  const m = mediana(atrasos)
  return {
    veces,
    texto: m < 1 ? 'Sueles hacerla a tiempo' : `Sueles hacerla ${Math.round(m)} días tarde`,
    normal: null,
    sugerencia: null,
    marca: null,
  }
}

/** Número para las cifras de siete segmentos: "07", "-03", "125". */
export function cifra(valor) {
  return valor < 0 ? `-${dos(-valor)}` : dos(valor)
}

/** Primero lo más avanzado del ciclo (las vencidas arriba); a igualdad, por nombre. */
export function ordenar(rutinas, ahora) {
  return rutinas
    .map((r) => ({ r, e: estadoDe(r, ahora) }))
    .sort((a, b) => b.e.fraccion - a.e.fraccion || a.r.nombre.localeCompare(b.r.nombre, 'es'))
}

/** Cuántas hay en cada nivel, para el resumen de arriba. */
export function resumen(rutinas, ahora) {
  const n = [0, 0, 0, 0]
  rutinas.forEach((r) => { n[estadoDe(r, ahora).nivel] += 1 })
  return { reposo: n[0], aviso: n[1], urgente: n[2], vencidas: n[3], total: rutinas.length }
}
