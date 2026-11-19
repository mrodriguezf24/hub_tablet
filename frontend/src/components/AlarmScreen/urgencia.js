export const NIVELES = [
  { id: 'reposo', label: 'REPOSO', jp: '平常' },
  { id: 'aviso', label: 'AVISO', jp: '注意' },
  { id: 'urgente', label: 'URGENTE', jp: '緊急' },
  { id: 'critico', label: 'CRÍTICO', jp: '危険' },
]

// Valores por defecto; se sobrescriben con alarm.thresholds_minutes de config.yaml
export const UMBRALES = { aviso: 15, urgente: 5, critico: 1 }

/**
 * Índice del nivel (0..3) para los segundos que faltan.
 * Más de `aviso` min = reposo · entre urgente y aviso = aviso · entre critico y urgente = urgente · menos de `critico` = crítico.
 */
export function nivelDe(restanteSeg, umbrales = UMBRALES) {
  const u = { ...UMBRALES, ...umbrales }
  if (restanteSeg > u.aviso * 60) return 0
  if (restanteSeg > u.urgente * 60) return 1
  if (restanteSeg > u.critico * 60) return 2
  return 3
}
