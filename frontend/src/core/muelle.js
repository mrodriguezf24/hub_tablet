/**
 * Muelle amortiguado para gestos: lleva `x` hasta `hasta` conservando la velocidad con la que
 * venía el dedo (px/s), así un gesto interrumpido o soltado en movimiento sigue siendo continuo.
 * Casi crítico (sin rebote): es una interfaz de trabajo, no un juguete.
 * Devuelve { cancelar, posicion }.
 */
export function muelle({ desde, hasta, velocidad = 0, rigidez = 420, amortiguacion = 40, alFrame, alTerminar }) {
  let x = desde
  let v = velocidad
  let previo = performance.now()
  let raf = 0
  let vivo = true

  const paso = (t) => {
    if (!vivo) return
    const dt = Math.min((t - previo) / 1000, 1 / 30)
    previo = t
    // Pasos pequeños: estable aunque el fotograma tarde
    const n = Math.max(1, Math.ceil(dt / 0.004))
    const h = dt / n
    for (let i = 0; i < n; i++) {
      v += (-rigidez * (x - hasta) - amortiguacion * v) * h
      x += v * h
    }
    if (Math.abs(x - hasta) < 0.25 && Math.abs(v) < 8) {
      vivo = false
      alFrame(hasta)
      alTerminar?.()
      return
    }
    alFrame(x)
    raf = requestAnimationFrame(paso)
  }
  raf = requestAnimationFrame(paso)

  return {
    cancelar: () => { vivo = false; cancelAnimationFrame(raf) },
    posicion: () => x,
  }
}
