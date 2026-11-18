import { useEffect, useState } from 'react'

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']

function useApi(path, refreshMs = 60000) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    let vivo = true
    const cargar = () =>
      fetch(path)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((d) => vivo && (setData(d), setError(false)))
        .catch(() => vivo && setError(true))
    cargar()
    const id = setInterval(cargar, refreshMs)
    return () => { vivo = false; clearInterval(id) }
  }, [path, refreshMs])
  return { data, error }
}

export default function App() {
  const [ahora, setAhora] = useState(new Date())
  useEffect(() => {
    const id = setInterval(() => setAhora(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  const [completa, setCompleta] = useState(false)
  useEffect(() => {
    const alCambiar = () => setCompleta(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', alCambiar)
    return () => document.removeEventListener('fullscreenchange', alCambiar)
  }, [])
  // Chrome solo permite pantalla completa tras un toque del usuario
  const alternarPantallaCompleta = () => {
    if (document.fullscreenElement) document.exitFullscreen()
    else document.documentElement.requestFullscreen?.().catch(() => {})
  }

  const salud = useApi('/api/health')
  const eventos = useApi('/api/tablero_vida/eventos')
  const tareas = useApi('/api/tablero_vida/tareas')

  const hoyISO = ahora.toLocaleDateString('sv-SE') // AAAA-MM-DD en hora local
  const diaHoy = DIAS[ahora.getDay()]
  const fechaTexto = ahora.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
  const fechaBonita = fechaTexto.charAt(0).toUpperCase() + fechaTexto.slice(1)
  const eventosHoy = (eventos.data || []).filter((e) => e.inicio.startsWith(hoyISO))
  const tareasHoy = (tareas.data || []).filter((t) => t.dia === diaHoy && t.estado !== 'hecha')

  return (
    <main className="hoy">
      <section className="col">
        <h2>Agenda de hoy</h2>
        {eventos.error && <p className="aviso">Sin conexión con el backend</p>}
        {!eventos.error && eventosHoy.length === 0 && <p className="vacio">Sin eventos hoy</p>}
        <ul>
          {eventosHoy.map((e) => (
            <li key={e.inicio + e.titulo}>
              <strong>{e.inicio.slice(11, 16)}</strong> {e.titulo}
            </li>
          ))}
        </ul>
      </section>

      <section className="col">
        <h2>Tareas de hoy</h2>
        {!tareas.error && tareasHoy.length === 0 && <p className="vacio">Todo al día</p>}
        <ul>
          {tareasHoy.map((t) => (
            <li key={t.tarea}>{t.tarea} <span className={'prio ' + t.prioridad}>{t.prioridad}</span></li>
          ))}
        </ul>
      </section>

      <section className="col derecha">
        <div className="reloj" onClick={alternarPantallaCompleta}>
          {ahora.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
        </div>
        <div className="fecha">{fechaBonita}</div>
        {!completa && <p className="pista">Toca el reloj para pantalla completa</p>}
        <p className={salud.error ? 'estado mal' : 'estado ok'}>
          {salud.error
            ? 'Backend sin respuesta'
            : salud.data
              ? `Backend ${salud.data.estado} · modo ${salud.data.modo}`
              : 'Conectando…'}
        </p>
      </section>
    </main>
  )
}
