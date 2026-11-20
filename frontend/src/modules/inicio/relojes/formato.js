export const dos = (n) => String(Math.floor(n)).padStart(2, '0')

/**
 * Cifras para SegmentDisplay: una parte grande y otra pequeña.
 * Menos de una hora: MM:SS (y centésimas si `cs`). Una hora o más: HH:MM y :SS.
 */
export function cifras(ms, { cs = false } = {}) {
  const t = Math.max(0, ms)
  const h = Math.floor(t / 3600000)
  const m = Math.floor(t / 60000) % 60
  const s = Math.floor(t / 1000) % 60
  if (h >= 1) return { grande: `${dos(h)}:${dos(m)}`, pequeno: `:${dos(s)}` }
  return { grande: `${dos(m)}:${dos(s)}`, pequeno: cs ? `.${dos((t % 1000) / 10)}` : '' }
}

/** Cuenta atrás: redondea hacia arriba para que 00:00 llegue justo al terminar. */
export const alSegundo = (ms) => Math.ceil(Math.max(0, ms) / 1000) * 1000

/** "1 h 05 min", "25 min", "45 s" */
export function duracionTexto(ms) {
  const total = Math.round(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor(total / 60) % 60
  const s = total % 60
  if (h) return `${h} h${m ? ` ${dos(m)} min` : ''}`
  if (m) return `${m} min${s ? ` ${dos(s)} s` : ''}`
  return `${s} s`
}

/** "8 h 12 min", "35 min", "menos de 1 min" */
export function faltaTexto(ms) {
  const min = Math.max(0, Math.ceil(ms / 60000))
  if (min < 1) return 'menos de 1 min'
  const h = Math.floor(min / 60)
  const m = min % 60
  if (h >= 24) { const d = Math.floor(h / 24); return `${d} ${d === 1 ? 'día' : 'días'} ${h % 24} h` }
  return h ? `${h} h${m ? ` ${dos(m)} min` : ''}` : `${m} min`
}
