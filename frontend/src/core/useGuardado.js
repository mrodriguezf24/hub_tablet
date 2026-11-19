import { useCallback, useState } from 'react'

/** useState que recuerda su valor en localStorage (si el navegador lo permite). */
export function useGuardado(clave, defecto, validos) {
  const [valor, setValor] = useState(() => {
    try {
      const v = localStorage.getItem(clave)
      return v !== null && (!validos || validos.includes(v)) ? v : defecto
    } catch {
      return defecto
    }
  })
  const cambiar = useCallback((nuevo) => {
    setValor(nuevo)
    try { localStorage.setItem(clave, nuevo) } catch {}
  }, [clave])
  return [valor, cambiar]
}
