import { useSyncExternalStore } from 'react'

/*
 * Reproductor único de sonidos del hub. Lee /sounds/lotes.json y reproduce por papel: sonar('alarma-critico').
 * - Un lote es una carpeta de /sounds con el mismo juego de nombres; si le falta un archivo se usa el del lote de respaldo.
 * - El lote sale del tema (ligar) o es uno fijo. Volumen y interruptores se guardan en este dispositivo (localStorage).
 * - Los navegadores solo dejan sonar tras un gesto del usuario: el primer toque desbloquea el audio. Una alarma que
 *   suene antes de ese primer toque puede quedar muda (la vibración y el aviso en pantalla siguen funcionando).
 * - Los papeles de interfaz (ui-*, reloj-flip, reloj-tic) solo suenan con el interruptor de clics activado;
 *   las alarmas, con el interruptor general.
 */

const RUTA = '/sounds/'
const CLAVE = 'hub.sonidos'
const MAXIMO_S = 180 // una alarma que nadie apaga se calla sola
const PAUSA_REPETIR_S = 1.2
const DEFECTO = { activo: true, volumen: 70, ui: false, ligar: true, lote: 'base' }

const leer = () => {
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE))
    if (!g || typeof g !== 'object') return { ...DEFECTO }
    return {
      activo: typeof g.activo === 'boolean' ? g.activo : DEFECTO.activo,
      volumen: Number.isFinite(g.volumen) ? Math.min(100, Math.max(0, g.volumen)) : DEFECTO.volumen,
      ui: typeof g.ui === 'boolean' ? g.ui : DEFECTO.ui,
      ligar: typeof g.ligar === 'boolean' ? g.ligar : DEFECTO.ligar,
      lote: typeof g.lote === 'string' ? g.lote : DEFECTO.lote,
    }
  } catch {
    return { ...DEFECTO }
  }
}

// Estado inmutable: cada cambio crea uno nuevo para que useSyncExternalStore lo detecte
let estado = { ajustes: leer(), tema: null, manifiesto: null }
const oyentes = new Set()
const emitir = (parche) => { estado = { ...estado, ...parche }; oyentes.forEach((f) => f()) }

export const lotesDe = () => estado.manifiesto?.lotes ?? []

/** Lote que suena ahora: el del tema (si está ligado) o el elegido. */
export function loteActual(e = estado) {
  const m = e.manifiesto
  const respaldo = m?.respaldo ?? 'base'
  const existe = (id) => m?.lotes.some((l) => l.id === id)
  if (!e.ajustes.ligar) return existe(e.ajustes.lote) ? e.ajustes.lote : respaldo
  const t = e.tema ?? ''
  const sug = m?.lotes.find((l) => l.tema_sugerido && (t === l.tema_sugerido || t.startsWith(l.tema_sugerido + '-')))
  if (sug) return sug.id
  return t === 'nerv-neon' && existe('neon') ? 'neon' : respaldo // la familia terminal comparte el lote neón
}

// --- Manifiesto ---
fetch(RUTA + 'lotes.json')
  .then((r) => (r.ok ? r.json() : null))
  .then((m) => { if (m && Array.isArray(m.lotes)) emitir({ manifiesto: m }) })
  .catch(() => {})

// --- Audio ---
let ctx = null
let maestro = null

function contexto() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)()
      maestro = ctx.createGain()
      maestro.gain.value = estado.ajustes.volumen / 100
      maestro.connect(ctx.destination)
    } catch {
      ctx = null
    }
  }
  return ctx
}

export function desbloquear() {
  const c = contexto()
  if (c?.state === 'suspended') c.resume().catch(() => {})
  return c?.state === 'running'
}

if (typeof window !== 'undefined') {
  const eventos = ['pointerup', 'click', 'keydown', 'touchend']
  const una = () => { if (desbloquear()) eventos.forEach((n) => window.removeEventListener(n, una, true)) }
  eventos.forEach((n) => window.addEventListener(n, una, true))
}

const buffers = new Map() // "lote/papel" → Promise<AudioBuffer | null>

async function descargar(lote, papel) {
  try {
    const r = await fetch(`${RUTA}${lote}/${papel}.ogg`)
    // En desarrollo, un archivo que falta devuelve la página de inicio con 200: no es audio
    if (!r.ok || (r.headers.get('content-type') ?? '').includes('text/html')) return null
    const datos = await r.arrayBuffer()
    const c = contexto()
    return c ? await c.decodeAudioData(datos) : null
  } catch {
    return null
  }
}

function cargar(lote, papel) {
  const clave = `${lote}/${papel}`
  if (!buffers.has(clave)) {
    const respaldo = estado.manifiesto?.respaldo ?? 'base'
    buffers.set(clave, descargar(lote, papel).then((b) => b ?? (lote !== respaldo ? cargar(respaldo, papel) : null)))
  }
  const p = buffers.get(clave)
  p.then((b) => { if (!b) buffers.delete(clave) }) // un fallo no se recuerda: se reintenta la próxima vez
  return p
}

const esDeInterfaz = (papel) => papel.startsWith('ui-') || papel === 'reloj-flip' || papel === 'reloj-tic'
const SIN_FUNCION = () => {}

function iniciar(lote, papel, { repetir = false, alFallar, maximo = MAXIMO_S } = {}) {
  const c = contexto()
  if (!c) { alFallar?.(); return SIN_FUNCION }
  desbloquear()
  const bucle = estado.manifiesto?.bucle?.includes(papel) ?? false
  let vivo = true
  let fuente = null
  let temporizador = null
  let tope = null

  const parar = () => {
    vivo = false
    clearTimeout(temporizador)
    clearTimeout(tope)
    if (fuente) {
      try { fuente.onended = null; fuente.stop() } catch { /* ya había terminado */ }
      fuente = null
    }
  }

  cargar(lote, papel).then((buf) => {
    if (!vivo) return
    if (!buf) { alFallar?.(); return }
    if (c.state !== 'running') return // sin gesto previo el navegador no deja sonar
    const reproducir = () => {
      if (!vivo) return
      const f = c.createBufferSource()
      f.buffer = buf
      f.loop = bucle
      f.connect(maestro)
      fuente = f
      if (repetir && !bucle) f.onended = () => { if (vivo) temporizador = setTimeout(reproducir, PAUSA_REPETIR_S * 1000) }
      f.start()
    }
    reproducir()
    if (bucle || repetir) tope = setTimeout(parar, maximo * 1000)
  })
  return parar
}

/**
 * Reproduce un papel con el lote actual. Devuelve la función que lo detiene.
 *   repetir:  si el papel no es de bucle, vuelve a sonar hasta que se detenga (o pasen `maximo` segundos)
 *   alFallar: se llama si no se pudo cargar ni el archivo ni el de respaldo (para usar otro aviso)
 * Los papeles de bucle (alarma urgente y crítica) suenan seguidos hasta detenerlos.
 */
export function sonar(papel, opciones = {}) {
  const a = estado.ajustes
  if (!a.activo || (esDeInterfaz(papel) && !a.ui)) return SIN_FUNCION
  return iniciar(loteActual(), papel, opciones)
}

let pruebaActual = null
/** Prueba un lote (aunque no sea el actual): suena un papel corto de ese lote. */
export function probar(lote) {
  pruebaActual?.()
  pruebaActual = estado.ajustes.activo ? iniciar(lote, 'alarma-aviso') : null
}

// --- Ajustes ---
const guardar = (parche) => {
  const ajustes = { ...estado.ajustes, ...parche }
  try { localStorage.setItem(CLAVE, JSON.stringify(ajustes)) } catch { /* sin almacenamiento: vale hasta recargar */ }
  if (maestro && 'volumen' in parche) maestro.gain.setTargetAtTime(ajustes.volumen / 100, ctx.currentTime, 0.02)
  emitir({ ajustes })
}

/** El tema en uso (para el lote ligado al tema). */
export const ponerTema = (tema) => { if (tema !== estado.tema) emitir({ tema }) }

const acciones = {
  activar: (activo) => guardar({ activo }),
  volumenA: (volumen) => guardar({ volumen: Math.round(volumen) }),
  interfaz: (ui) => guardar({ ui }),
  setLigar: (ligar) => guardar({ ligar }),
  // Elegir un lote concreto lo fija (deja de seguir al tema)
  elegirLote: (lote) => guardar({ lote, ligar: false }),
  probar,
}

const suscribir = (f) => { oyentes.add(f); return () => oyentes.delete(f) }

/** Estado y acciones de los ajustes de sonido, para la pestaña Pantalla. */
export function useSonidos() {
  const e = useSyncExternalStore(suscribir, () => estado)
  return { ...e.ajustes, lotes: e.manifiesto?.lotes ?? [], loteActual: loteActual(e), ...acciones }
}
