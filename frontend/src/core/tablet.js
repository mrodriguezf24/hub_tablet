import { useCallback, useEffect, useRef, useState } from 'react'
import { useGuardado } from './useGuardado.js'

/** Vibración corta (solo donde el dispositivo la soporta). */
export const vibrar = (patron = 8) => {
  try { navigator.vibrate?.(patron) } catch {}
}

const enPantallaCompleta = () => Boolean(document.fullscreenElement)
// Una app instalada con display "fullscreen" ya arranca a pantalla completa, sin necesitar ningún toque
const instaladaCompleta = () => window.matchMedia?.('(display-mode: fullscreen)').matches ?? false

// El navegador avisa de que la app se puede instalar (solo con HTTPS); se guarda el aviso para usarlo desde el menú
let eventoInstalar = null
const oyentesInstalar = new Set()
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    eventoInstalar = e
    oyentesInstalar.forEach((f) => f())
  })
  window.addEventListener('appinstalled', () => {
    eventoInstalar = null
    oyentesInstalar.forEach((f) => f())
  })
}

const SELECTOR_TACTIL = 'button, [role="button"], [role="radio"], [role="menuitemradio"], [role="menuitemcheckbox"]'

/**
 * Funciones pensadas para la tablet.
 *
 * - Pantalla completa: el navegador no permite entrar sin un gesto, así que el primer toque
 *   (o tecla) tras abrir la página la activa (`fullscreen_on_start`). Una app instalada con
 *   display "fullscreen" arranca ya a pantalla completa.
 * - Pantalla siempre encendida (Wake Lock; requiere HTTPS o localhost).
 * - Vibración corta al tocar botones y al sonar una alarma.
 * Las dos últimas se activan desde el menú ⋮ y se recuerdan en el dispositivo.
 */
export function useTablet(cfg) {
  const alIniciar = cfg?.fullscreen_on_start !== false
  const [completa, setCompleta] = useState(enPantallaCompleta)
  const [mantenerTxt, setMantenerTxt] = useGuardado('hub.tablet.encendida', 'si', ['si', 'no'])
  const [vibracionTxt, setVibracionTxt] = useGuardado('hub.tablet.vibracion', 'si', ['si', 'no'])
  const mantener = mantenerTxt === 'si'
  const vibracion = vibracionTxt === 'si'
  const wakeDisponible = typeof navigator !== 'undefined' && 'wakeLock' in navigator

  useEffect(() => {
    const alCambiar = () => setCompleta(enPantallaCompleta())
    alCambiar()
    document.addEventListener('fullscreenchange', alCambiar)
    return () => document.removeEventListener('fullscreenchange', alCambiar)
  }, [])

  const alternarCompleta = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen()
    else document.documentElement.requestFullscreen?.().catch(() => {})
  }, [])

  // Al abrir, el navegador solo deja entrar en pantalla completa tras un gesto: la pantalla de arranque
  // pide un toque y el primer clic (un toque cuenta como clic) o tecla la activa. Una sola vez, para no
  // pelearse con quien la cierra a propósito.
  const puedeCompleta = Boolean(document.documentElement.requestFullscreen)
  const [inicioPendiente, setInicioPendiente] = useState(
    () => alIniciar && puedeCompleta && !enPantallaCompleta() && !instaladaCompleta(),
  )
  useEffect(() => { if (!alIniciar) setInicioPendiente(false) }, [alIniciar])
  useEffect(() => {
    if (enPantallaCompleta()) setInicioPendiente(false)
  }, [completa])
  useEffect(() => {
    if (!inicioPendiente) return
    const entrar = () => {
      document.documentElement.requestFullscreen().catch(() => {})
      setInicioPendiente(false)
    }
    window.addEventListener('click', entrar, true)
    window.addEventListener('keydown', entrar, true)
    return () => {
      window.removeEventListener('click', entrar, true)
      window.removeEventListener('keydown', entrar, true)
    }
  }, [inicioPendiente])

  // Instalar como app (solo con HTTPS): una app instalada abre ya a pantalla completa, sin ningún toque
  const [, refrescar] = useState(0)
  useEffect(() => {
    const f = () => refrescar((n) => n + 1)
    oyentesInstalar.add(f)
    return () => oyentesInstalar.delete(f)
  }, [])
  const instalar = useCallback(async () => {
    const ev = eventoInstalar
    if (!ev) return
    ev.prompt()
    await ev.userChoice
    eventoInstalar = null
    oyentesInstalar.forEach((f) => f())
  }, [])

  // Pantalla siempre encendida
  useEffect(() => {
    if (!mantener || !wakeDisponible) return
    let candado = null
    let vivo = true
    const pedir = async () => {
      try {
        candado = await navigator.wakeLock.request('screen')
        if (!vivo) candado.release()
      } catch {}
    }
    const alVolver = () => { if (document.visibilityState === 'visible') pedir() }
    pedir()
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      vivo = false
      document.removeEventListener('visibilitychange', alVolver)
      candado?.release().catch(() => {})
    }
  }, [mantener, wakeDisponible])

  // Vibración al tocar cualquier botón
  useEffect(() => {
    if (!vibracion) return
    const alTocar = (e) => { if (e.pointerType === 'touch' && e.target.closest?.(SELECTOR_TACTIL)) vibrar(8) }
    document.addEventListener('pointerdown', alTocar, true)
    return () => document.removeEventListener('pointerdown', alTocar, true)
  }, [vibracion])

  return {
    completa,
    alternarCompleta,
    inicioPendiente,
    seguro: window.isSecureContext,
    esApp: instaladaCompleta() || (window.matchMedia?.('(display-mode: standalone)').matches ?? false),
    instalable: Boolean(eventoInstalar),
    instalar,
    mantener,
    setMantener: (v) => setMantenerTxt(v ? 'si' : 'no'),
    wakeDisponible,
    vibracion,
    setVibracion: (v) => setVibracionTxt(v ? 'si' : 'no'),
  }
}

/**
 * Deslizar el dedo en horizontal. Devuelve los manejadores para el contenedor.
 * onIzquierda = el dedo va hacia la izquierda (siguiente), onDerecha = hacia la derecha (anterior).
 */
export function useDeslizar({ onIzquierda, onDerecha, activo = true }) {
  const inicio = useRef(null)
  const onPointerDown = (e) => {
    // Zonas con su propio gesto horizontal (el carrusel de relojes) o de lectura (un correo abierto)
    // no cambian de vista
    if (e.target.closest?.('.rm__viewport, [data-sin-deslizar]')) { inicio.current = null; return }
    inicio.current = activo && e.pointerType !== 'mouse' ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null
  }
  const onPointerUp = (e) => {
    const i = inicio.current
    inicio.current = null
    if (!i) return
    const dx = e.clientX - i.x
    const dy = e.clientY - i.y
    // Gesto claro: largo, casi horizontal y rápido
    if (Math.abs(dx) < 90 || Math.abs(dy) > Math.abs(dx) * 0.6 || e.timeStamp - i.t > 700) return
    if (dx < 0) onIzquierda?.()
    else onDerecha?.()
  }
  return { onPointerDown, onPointerUp, onPointerCancel: () => { inicio.current = null } }
}
