import { useEffect, useState } from 'react'

export function useApi(path, refreshMs = 60000) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(false)
  const [actualizado, setActualizado] = useState(null) // instante (ms) de la última respuesta correcta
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
  }, [path, refreshMs])
  return { data, error, actualizado }
}
