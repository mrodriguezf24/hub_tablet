import { useCallback, useEffect, useRef, useState } from 'react'
import Panel from '../../../components/Panel/Panel.jsx'
import { ErrorApi, llamar } from '../api.js'
import Teclado, { ICONOS_TECLADO } from './Teclado.jsx'

const LARGO_MIN = 4
const LARGO_MAX = 6

/**
 * Puerta de Finanzas: pide el PIN (o lo crea la primera vez). El PIN se comprueba en el backend, que lleva la cuenta
 * de los fallos y bloquea la entrada; aquí solo se muestra lo que diga (intentos que quedan, espera).
 *
 * modo: 'entrar' | 'crear'. espera: segundos de bloqueo ya en marcha al abrir la página.
 */
export default function Pin({ modo, espera: esperaInicial = 0, onListo }) {
  const crear = modo === 'crear'
  const [pin, setPin] = useState('')
  const [primero, setPrimero] = useState(null) // al crear: el PIN de la primera vez, a la espera de confirmarlo
  const [error, setError] = useState(null)
  const [sacudir, setSacudir] = useState(0) // cuenta de errores: reinicia la animación aunque se repita
  const [espera, setEspera] = useState(esperaInicial)
  const [enviando, setEnviando] = useState(false)
  const enCurso = useRef(false)

  useEffect(() => {
    if (espera <= 0) return
    const id = setInterval(() => setEspera((s) => Math.max(0, s - 1)), 1000)
    return () => clearInterval(id)
  }, [espera > 0]) // eslint-disable-line react-hooks/exhaustive-deps

  const fallar = (mensaje) => {
    setError(mensaje)
    setSacudir((n) => n + 1)
    setPin('')
  }

  const confirmar = useCallback(async () => {
    if (enCurso.current || pin.length < LARGO_MIN) return
    if (crear && primero === null) { setPrimero(pin); setPin(''); setError(null); return }
    if (crear && pin !== primero) { setPrimero(null); fallar('Los dos PIN no coinciden. Empieza de nuevo.'); return }
    enCurso.current = true
    setEnviando(true)
    try {
      const r = await llamar(crear ? '/pin/crear' : '/entrar', { metodo: 'POST', cuerpo: { pin }, auth: false })
      onListo(r.token)
    } catch (e) {
      if (e instanceof ErrorApi && e.estado === 429) setEspera(e.espera || 60)
      if (crear) setPrimero(null)
      fallar(e.message)
    } finally {
      enCurso.current = false
      setEnviando(false)
    }
  }, [pin, primero, crear, onListo])

  const pulsar = useCallback((tecla) => {
    if (espera > 0 || enCurso.current) return
    if (tecla === 'borrar') { setPin((p) => p.slice(0, -1)); return }
    if (tecla === 'enviar') { confirmar(); return }
    if (/^\d$/.test(tecla)) { setError(null); setPin((p) => (p.length < LARGO_MAX ? p + tecla : p)) }
  }, [espera, confirmar])

  // Teclado físico (ratón y teclado en el PC)
  useEffect(() => {
    const alTeclear = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (/^\d$/.test(e.key)) pulsar(e.key)
      else if (e.key === 'Backspace') pulsar('borrar')
      else if (e.key === 'Enter') pulsar('enviar')
    }
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
  }, [pulsar])

  const titulo = crear ? (primero === null ? 'Crea un PIN' : 'Repite el PIN') : 'Introduce tu PIN'
  const ayuda = crear
    ? primero === null ? 'De 4 a 6 números. Protege tus finanzas en este hub.' : 'Escríbelo otra vez para confirmarlo.'
    : 'Tus finanzas están protegidas.'

  return (
    <div className="fz__puerta">
      <Panel hazard className="fz__pin">
        <div className="fz__pin-cuerpo">
          <h2 className="fz__pin-titulo">
            <span className="fz__pin-jp" aria-hidden="true">家計</span>
            Finanzas
          </h2>
          <p className="fz__pin-ayuda" id="pin-ayuda">{titulo}. {ayuda}</p>

          <div
            className={'fz__puntos' + (sacudir ? ' is-error' : '')}
            key={sacudir /* un nuevo elemento por error: la sacudida se repite siempre */}
            role="img"
            aria-label={`${pin.length} de ${LARGO_MAX} números escritos`}
          >
            {Array.from({ length: LARGO_MAX }, (_, i) => <i key={i} className={i < pin.length ? 'is-on' : ''} />)}
          </div>

          <p className="fz__pin-mensaje" role="alert" aria-live="assertive">
            {espera > 0 ? `Demasiados intentos. Espera ${espera} s.` : error}
          </p>

          <Teclado
            onTecla={pulsar}
            deshabilitado={espera > 0}
            izq={{ id: 'borrar', etiqueta: 'Borrar', icono: ICONOS_TECLADO.borrar, deshabilitada: pin.length === 0 }}
            der={{ id: 'enviar', etiqueta: crear && primero === null ? 'Siguiente' : 'Entrar', icono: ICONOS_TECLADO.entrar, primaria: true, deshabilitada: pin.length < LARGO_MIN || enviando }}
          />
        </div>
      </Panel>
    </div>
  )
}
