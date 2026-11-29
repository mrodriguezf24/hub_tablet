import { sonar as sonarPapel } from '../../../core/sonidos.js'

/*
 * Avisos de los relojes. Suenan con el lote de sonidos elegido (core/sonidos.js); si no se pudo cargar ningún archivo,
 * se usan los avisos de abajo: Web Audio sin archivos, solo osciladores con envolvente suave (sin clics).
 * El navegador solo deja sonar tras un gesto del usuario, así que el primer toque en la app
 * desbloquea el audio; una alarma que suene sin que nadie haya tocado la pantalla desde que se abrió
 * puede quedar muda (la vibración y el aviso en pantalla siguen funcionando).
 */
let ctx = null

export function desbloquear() {
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)()
    if (ctx.state === 'suspended') ctx.resume()
  } catch {}
  return ctx?.state === 'running'
}

if (typeof window !== 'undefined') {
  const eventos = ['pointerup', 'click', 'keydown', 'touchend']
  const una = () => {
    if (desbloquear()) eventos.forEach((n) => window.removeEventListener(n, una, true))
  }
  eventos.forEach((n) => window.addEventListener(n, una, true))
}

function nota(frecuencia, inicio, duracion, volumen, tipo = 'sine') {
  const osc = ctx.createOscillator()
  const ganancia = ctx.createGain()
  osc.type = tipo
  osc.frequency.value = frecuencia
  ganancia.gain.setValueAtTime(0.0001, inicio)
  ganancia.gain.exponentialRampToValueAtTime(volumen, inicio + 0.01)
  ganancia.gain.exponentialRampToValueAtTime(0.0001, inicio + duracion)
  osc.connect(ganancia).connect(ctx.destination)
  osc.start(inicio)
  osc.stop(inicio + duracion + 0.05)
}

// [frecuencias], separación entre notas, duración de cada una, periodo de repetición (s)
const PATRONES = {
  alarma: { notas: [880, 880, 880, 880], paso: 0.18, dur: 0.1, periodo: 1.6, vol: 0.28, tipo: 'triangle' },
  temporizador: { notas: [660, 880, 1100], paso: 0.2, dur: 0.14, periodo: 2.2, vol: 0.26, tipo: 'sine' },
  pomodoro: { notas: [784, 1175], paso: 0.32, dur: 0.5, periodo: 3.4, vol: 0.24, tipo: 'sine' },
}
const MAXIMO_S = 60

const PAPEL = { alarma: 'alarma-urgente', temporizador: 'alarma-aviso', pomodoro: 'alarma-reposo' }

/** Empieza a sonar en bucle. Devuelve la función que lo detiene (también se detiene sola tras un minuto). */
export function sonar(tipo) {
  let respaldo = null
  const parar = sonarPapel(PAPEL[tipo] ?? PAPEL.alarma, { repetir: true, maximo: MAXIMO_S, alFallar: () => { respaldo = sonarOsciladores(tipo) } })
  return () => { parar(); respaldo?.() }
}

function sonarOsciladores(tipo) {
  desbloquear()
  const p = PATRONES[tipo] ?? PATRONES.alarma
  let activo = true
  const rafaga = () => {
    if (!activo || !ctx || ctx.state !== 'running') return
    const t0 = ctx.currentTime + 0.02
    p.notas.forEach((f, i) => nota(f, t0 + i * p.paso, p.dur, p.vol, p.tipo))
  }
  rafaga()
  const id = setInterval(rafaga, p.periodo * 1000)
  const tope = setTimeout(() => detener(), MAXIMO_S * 1000)
  function detener() {
    activo = false
    clearInterval(id)
    clearTimeout(tope)
  }
  return detener
}
