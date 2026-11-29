import { useCallback, useEffect, useState } from 'react'
import { sonar } from './sonidos.js'

export function useApi(path, refreshMs = 60000) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(false)
  const [actualizado, setActualizado] = useState(null) // instante (ms) de la última respuesta correcta
  const [tick, setTick] = useState(0)
  const recargar = useCallback(() => setTick((t) => t + 1), []) // pide los datos otra vez ahora mismo
  useEffect(() => {
    let vivo = true
    const cargar = () =>
      fetch(path)
        .then(async (r) => {
          if (r.ok) return r.json()
          // el backend explica el problema en "detail" (por ejemplo, sesión de Google caducada)
          let mensaje = 'Sin conexión con el backend'
          try { mensaje = (await r.json()).detail || mensaje } catch {}
          throw { mensaje }
        })
        .then((d) => vivo && (setData(d), setError(false), setActualizado(Date.now())))
        .catch((e) => vivo && setError(e?.mensaje || 'Sin conexión con el backend'))
    cargar()
    const id = setInterval(cargar, refreshMs)
    return () => { vivo = false; clearInterval(id) }
  }, [path, refreshMs, tick])
  return { data, error, actualizado, recargar }
}

/** POST con JSON. Si falla, lanza un Error cuyo mensaje explica qué pasó y cómo seguir. */
export async function enviar(path, cuerpo) {
  let r
  try {
    r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) })
  } catch {
    sonar('ui-error')
    throw new Error('No hay conexión con el hub. Comprueba que el PC esté encendido y vuelve a intentarlo.')
  }
  if (r.ok) return r.json()
  let detalle = null
  try { detalle = (await r.json()).detail } catch {}
  sonar('ui-error')
  throw new Error(typeof detalle === 'string' ? detalle : 'No se pudo guardar. Revisa los datos e inténtalo de nuevo.')
}
