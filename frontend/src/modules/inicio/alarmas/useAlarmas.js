import { useCallback, useState } from 'react'
import { useApi } from '../../../core/useApi.js'
import { UMBRALES } from '../../../components/AlarmScreen/urgencia.js'
import { claveMinuto } from '../relojes/useRelojes.js'

const KEY = 'hub.alarmas'
const DEFECTOS = { show_before_minutes: 30, snooze_minutes: 5, auto_off_minutes: 10 }

const leer = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} }
}
const guardar = (estado) => {
  try { localStorage.setItem(KEY, JSON.stringify(estado)) } catch {}
}

/**
 * Alarma de prueba sin backend: abre el hub con ?alarma=6 y suena dentro de 6 minutos
 * (?alarma a secas = 16). Nunca se guarda.
 */
function crearDemo() {
  const p = new URLSearchParams(window.location.search)
  if (!p.has('alarma')) return null
  const min = Number(p.get('alarma')) || 16
  return { id: 'demo', titulo: 'Entregar el informe de estadística', inicio: new Date(Date.now() + min * 60000).toISOString() }
}

/**
 * Convierte alarmas con hora y días (las del reloj de Hoy, y más adelante los hábitos) en alarmas de pantalla.
 * Solo las que piden aviso previo (avisoMin > 0): las demás suenan a su hora desde el reloj, como antes.
 * Se miran la ocurrencia de ayer, la de hoy y la de mañana; cada una lleva un id propio (alarma + minuto),
 * así "Apagar" una no apaga las siguientes. Una alarma de una sola vez se desactiva al sonar, pero su pantalla
 * sigue hasta que se apague o pase el tiempo (`ultima` guarda qué ocurrencia sonó).
 * Cada elemento: { id, hora: 'HH:MM', dias: [], activa, etiqueta, avisoMin, ultima }
 */
export function ocurrenciasConAviso(fuente, ahora, prefijo = 'reloj') {
  const salida = []
  for (const a of fuente) {
    if (!(a.avisoMin > 0)) continue
    const [h, m] = a.hora.split(':').map(Number)
    for (let d = -1; d <= 1; d++) {
      const c = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + d, h, m, 0, 0)
      if (a.dias.length && !a.dias.includes(c.getDay())) continue
      const clave = claveMinuto(c)
      if (!a.activa && a.ultima !== clave) continue
      salida.push({ id: `${prefijo}-${a.id}-${clave}`, titulo: a.etiqueta || 'Alarma', inicio: c.toISOString(), avisoMin: a.avisoMin, origen: prefijo, origenId: a.id })
    }
  }
  return salida
}

/**
 * Decide qué alarma debe verse ahora.
 * - Aparece `show_before_minutes` antes de su hora y se queda hasta apagarla.
 * - "Posponer" la oculta `snooze_minutes` y vuelve a aparecer.
 * - Pasados `auto_off_minutes` desde la hora (o desde el fin del aplazamiento) se retira sola.
 * El estado (apagadas / aplazadas) se guarda en localStorage para que sobreviva a una recarga.
 */
export function useAlarmas(ahora, config, relojes = [], habitos = []) {
  const api = useApi('/api/inicio/alarmas', 60000)
  const [demo] = useState(crearDemo)
  const [estado, setEstado] = useState(() => {
    const e = leer()
    delete e.demo
    return e
  })

  const cfg = { ...DEFECTOS, ...config?.alarm }
  const umbrales = { ...UMBRALES, ...config?.alarm?.thresholds_minutes }
  const ahoraMs = ahora.getTime()

  // Fuentes en una lista: backend (Calendar o ejemplo), alarmas del reloj de Hoy con aviso previo, hábitos con aviso y demo
  const lista = [...(api.data || []), ...ocurrenciasConAviso(relojes, ahora), ...ocurrenciasConAviso(habitos, ahora, 'habito'), ...(demo ? [demo] : [])]
  const activa = lista
    .filter((a) => {
      const e = estado[a.id]
      if (e?.apagada) return false
      const hora = new Date(a.inicio).getTime()
      if (e?.hasta) return ahoraMs >= e.hasta && ahoraMs - e.hasta < cfg.auto_off_minutes * 60000
      return hora - ahoraMs <= (a.avisoMin ?? cfg.show_before_minutes) * 60000 && ahoraMs - hora < cfg.auto_off_minutes * 60000
    })
    .sort((a, b) => new Date(a.inicio) - new Date(b.inicio))[0] || null

  const cambiar = useCallback((id, valor) => {
    setEstado((prev) => {
      const sig = { ...prev, [id]: valor }
      if (id !== 'demo') guardar(sig)
      return sig
    })
  }, [])

  return {
    activa,
    umbrales,
    ventanaMin: activa?.avisoMin ?? cfg.show_before_minutes,
    posponerMin: cfg.snooze_minutes,
    apagar: (id) => cambiar(id, { apagada: true }),
    posponer: (id) => cambiar(id, { hasta: Date.now() + cfg.snooze_minutes * 60000 }),
  }
}
