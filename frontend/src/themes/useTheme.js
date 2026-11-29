import { useCallback, useEffect, useState } from 'react'
import { DEFAULT_THEME, isTheme, layoutDe } from './index.js'

const KEY = 'hub.theme'

const leer = () => {
  try { return localStorage.getItem(KEY) } catch { return null }
}

// `data-layout` deja a la hoja de estilos distinguir temas que comparten colores pero no composición
const aplicar = (id) => {
  document.documentElement.dataset.theme = id
  document.documentElement.dataset.layout = layoutDe(id)
}

// Se llama antes del primer render para evitar un parpadeo con el tema equivocado
export function aplicarTemaGuardado() {
  const guardado = leer()
  aplicar(isTheme(guardado) ? guardado : DEFAULT_THEME)
}

/**
 * Tema activo. Prioridad: elección táctil (localStorage) > clave `theme` de
 * modules/inicio/config.yaml > tema por defecto.
 */
export function useTheme(temaConfig) {
  const [elegido, setElegido] = useState(leer)
  const id = isTheme(elegido) ? elegido : isTheme(temaConfig) ? temaConfig : DEFAULT_THEME

  useEffect(() => { aplicar(id) }, [id])

  const cambiar = useCallback((nuevo) => {
    if (!isTheme(nuevo)) return
    setElegido(nuevo)
    try { localStorage.setItem(KEY, nuevo) } catch {}
  }, [])

  return [id, cambiar]
}
