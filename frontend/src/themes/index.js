// Registro de temas. Añadir un tema = crear themes/<id>.css y una línea aquí.
// Los .css se cargan solos; no hay que importarlos a mano.
//
// `layout` (opcional) elige la composición de la vista Hoy:
//   'estandar' (por defecto) = reloj y clima arriba, Agenda y Pendientes abajo
//   'terminal'               = consola de mando: reloj grande, niveles y paneles laterales
import.meta.glob('./*.css', { eager: true })

export const THEMES = [
  { id: 'yoru', name: 'Yoru' },
  { id: 'yoru-neon', name: 'Yoru neón' },
  { id: 'yoru-lima', name: 'Yoru lima' },
  { id: 'yoru-ambar', name: 'Yoru ámbar' },
  { id: 'nerv-neon', name: 'Ámbar CRT', layout: 'terminal' },
  { id: 'e-ink', name: 'E-Ink mono', layout: 'terminal' },
]

export const DEFAULT_THEME = 'yoru'

export const isTheme = (id) => THEMES.some((t) => t.id === id)
export const layoutDe = (id) => THEMES.find((t) => t.id === id)?.layout ?? 'estandar'
