import { useEffect, useState } from 'react'
import { enviar, useApi } from '../../core/useApi.js'

/** "3:07" a partir de milisegundos. */
export function mmss(ms) {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/**
 * Lo que suena ahora. El backend consulta a Spotify cada pocos segundos; entre una respuesta y otra,
 * el progreso avanza aquí cada segundo para que la barra no vaya a saltos.
 */
export function useMusica(refrescoMs = 5000) {
  const api = useApi('/api/musica/ahora', refrescoMs)
  const [reloj, setReloj] = useState(Date.now())
  const d = api.data
  const sonando = Boolean(d?.sonando)

  useEffect(() => {
    if (!sonando) return
    const id = setInterval(() => setReloj(Date.now()), 1000)
    return () => clearInterval(id)
  }, [sonando])

  const desde = api.actualizado ?? reloj
  const progreso = d?.hay_pista ? Math.min(d.duracion_ms, d.progreso_ms + (sonando ? Math.max(0, reloj - desde) : 0)) : 0
  const control = async (accion, valor, extra) => {
    await enviar('/api/musica/control', { accion, valor, ...extra })
    api.recargar()
  }
  return { ...api, d, progreso, control }
}
