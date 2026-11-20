/** Rutinas típicas del hogar para empezar con un toque. Se editan después como cualquier otra. */
export const PLANTILLAS = [
  { nombre: 'Lavar la ropa', regla: { tipo: 'dias', cada: 7 } },
  { nombre: 'Cambiar las sábanas', regla: { tipo: 'dias', cada: 14 } },
  { nombre: 'Limpiar el filtro de la secadora', regla: { tipo: 'usos', cada: 5 } },
  { nombre: 'Limpiar la lavadora', regla: { tipo: 'dias', cada: 30 } },
  { nombre: 'Descongelar el congelador', regla: { tipo: 'dias', cada: 90 } },
  { nombre: 'Revisar los detectores de humo', regla: { tipo: 'dias', cada: 180 } },
  { nombre: 'Limpiar el filtro del aire acondicionado', regla: { tipo: 'fecha', mes: 4, dia: 1 } },
  { nombre: 'Revisión del coche', regla: { tipo: 'fecha', mes: 3, dia: 1 } },
]
