import { useCallback, useState } from 'react'
import { useApi } from '../../../core/useApi.js'
import { UMBRALES } from '../../../components/AlarmScreen/urgencia.js'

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
 * Decide qué alarma debe verse ahora.
 * - Aparece `show_before_minutes` antes de su hora y se queda hasta apagarla.
 * - "Posponer" la oculta `snooze_minutes` y vuelve a aparecer.
 * - Pasados `auto_off_minutes` desde la hora (o desde el fin del aplazamiento) se retira sola.
 * El estado (apagadas / aplazadas) se guarda en localStorage para que sobreviva a una recarga.
 */
export function useAlarmas(ahora, config) {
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

  const lista = [...(api.data || []), ...(demo ? [demo] : [])]
  const activa = lista
    .filter((a) => {
      const e = estado[a.id]
      if (e?.apagada) return false
      const hora = new Date(a.inicio).getTime()
      if (e?.hasta) return ahoraMs >= e.hasta && ahoraMs - e.hasta < cfg.auto_off_minutes * 60000
      return hora - ahoraMs <= cfg.show_before_minutes * 60000 && ahoraMs - hora < cfg.auto_off_minutes * 60000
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
    ventanaMin: cfg.show_before_minutes,
    posponerMin: cfg.snooze_minutes,
    apagar: (id) => cambiar(id, { apagada: true }),
    posponer: (id) => cambiar(id, { hasta: Date.now() + cfg.snooze_minutes * 60000 }),
  }
}
