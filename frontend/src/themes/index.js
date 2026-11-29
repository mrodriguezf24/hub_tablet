// Registro de temas. Añadir un tema = crear themes/<id>.css y una línea aquí.
// Los .css se cargan solos; no hay que importarlos a mano.
//
// `layout` (opcional) elige la composición de la vista Hoy:
//   'estandar' (por defecto) = reloj y clima arriba, Agenda y Pendientes abajo
//   'terminal'               = consola de mando: reloj grande, niveles y paneles laterales
//   'flip'                   = reloj de sobremesa: reloj de tarjetas que giran, cuenta atrás con niveles, agenda y pendientes
//   'periodico'              = portada de periódico (cabecera, tres columnas, índice) y una cabecera y pie de página por vista
import.meta.glob('./*.css', { eager: true })

export const THEMES = [
  { id: 'yoru', name: 'Yoru' },
  { id: 'yoru-neon', name: 'Yoru neón' },
  { id: 'yoru-lima', name: 'Yoru lima' },
  { id: 'yoru-ambar', name: 'Yoru ámbar' },
  { id: 'nerv-neon', name: 'Ámbar CRT', layout: 'terminal' },
  { id: 'e-ink', name: 'E-Ink mono', layout: 'terminal' },
  { id: 'flip', name: 'Reloj flip', layout: 'flip' },
  { id: 'flip-noche', name: 'Reloj flip noche', layout: 'flip' },
  { id: 'periodico-estandar', name: 'Periódico papel' },
  { id: 'periodico-estandar-sepia', name: 'Periódico sepia' },
  { id: 'periodico-estandar-noche', name: 'Periódico noche' },
  { id: 'periodico', name: 'El Diario papel', layout: 'periodico' },
  { id: 'periodico-sepia', name: 'El Diario sepia', layout: 'periodico' },
  { id: 'periodico-noche', name: 'El Diario noche', layout: 'periodico' },
]

// Familias para el menú de Ajustes: se elige la familia y, dentro, la variante de color.
// Cada variante sigue siendo un tema con su id (lo guardado en localStorage no cambia).
// Una familia con `composiciones` (Periódico) además deja elegir la composición: cada una trae
// el id del tema para cada paleta, y `variantes` queda solo para las que no la tienen.
export const FAMILIAS = [
  {
    id: 'yoru',
    name: 'Yoru',
    variantes: [
      { id: 'yoru', name: 'Base' },
      { id: 'yoru-neon', name: 'Neón' },
      { id: 'yoru-lima', name: 'Lima' },
      { id: 'yoru-ambar', name: 'Ámbar' },
    ],
  },
  {
    id: 'terminal',
    name: 'Terminal',
    variantes: [
      { id: 'nerv-neon', name: 'Ámbar CRT' },
      { id: 'e-ink', name: 'E-Ink mono' },
    ],
  },
  {
    id: 'flip',
    name: 'Reloj flip',
    variantes: [
      { id: 'flip', name: 'Normal' },
      { id: 'flip-noche', name: 'Noche' },
    ],
  },
  {
    id: 'periodico',
    name: 'Periódico',
    composiciones: [
      { id: 'estandar', name: 'Estándar', temas: { papel: 'periodico-estandar', sepia: 'periodico-estandar-sepia', noche: 'periodico-estandar-noche' } },
      { id: 'diario', name: 'El Diario', temas: { papel: 'periodico', sepia: 'periodico-sepia', noche: 'periodico-noche' } },
    ],
    paletas: [
      { id: 'papel', name: 'Papel' },
      { id: 'sepia', name: 'Sepia' },
      { id: 'noche', name: 'Noche' },
    ],
  },
]

/** Familia a la que pertenece un tema, y (si la tiene) su composición y paleta. */
export function familiaDe(id) {
  for (const f of FAMILIAS) {
    if (f.variantes?.some((v) => v.id === id)) return { familia: f }
    for (const c of f.composiciones ?? []) {
      const paleta = Object.keys(c.temas).find((p) => c.temas[p] === id)
      if (paleta) return { familia: f, composicion: c.id, paleta }
    }
  }
  return { familia: FAMILIAS[0] }
}

export const DEFAULT_THEME = 'yoru'

export const isTheme = (id) => THEMES.some((t) => t.id === id)
export const layoutDe = (id) => THEMES.find((t) => t.id === id)?.layout ?? 'estandar'
