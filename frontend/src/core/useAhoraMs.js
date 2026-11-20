import { useEffect, useState } from 'react'

/** Milisegundos actuales al ritmo de la pantalla, solo mientras `activo`. */
export function useAhoraMs(activo = true) {
  const [ms, setMs] = useState(() => Date.now())
  useEffect(() => {
    if (!activo) return
    let raf
    const tick = () => { setMs(Date.now()); raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [activo])
  return ms
}
