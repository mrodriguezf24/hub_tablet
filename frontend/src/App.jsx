import { useEffect, useRef, useState } from 'react'

import { useApi } from './core/useApi.js'
import { useTheme } from './themes/useTheme.js'
import ThemeMenu from './themes/ThemeMenu/ThemeMenu.jsx'
import TopBar from './components/TopBar/TopBar.jsx'
import { layoutDe } from './themes/index.js'
import VistaHoy from './modules/inicio/VistaHoy/VistaHoy.jsx'
import VistaHoyTerminal from './modules/inicio/VistaHoyTerminal/VistaHoyTerminal.jsx'
import VistaAmbiente from './modules/inicio/VistaAmbiente/VistaAmbiente.jsx'
import AlarmScreen from './components/AlarmScreen/AlarmScreen.jsx'
import { useAlarmas } from './modules/inicio/alarmas/useAlarmas.js'
import VistaSemana from './modules/tablero_vida/VistaSemana/VistaSemana.jsx'
import { isoLocal } from './modules/tablero_vida/tareas.js'

const VISTAS = [{ id: 'hoy', label: 'Hoy' }, { id: 'semana', label: 'Semana' }]

export default function App() {
  const [ahora, setAhora] = useState(new Date())
  useEffect(() => {
    const id = setInterval(() => setAhora(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  const [vista, setVista] = useState('hoy')

  // Modo ambiente: tras N minutos sin tocar la pantalla se muestra una vista limpia y tenue
  const [ambiente, setAmbiente] = useState(false)
  const ultimaActividad = useRef(Date.now())
  const config = useApi('/api/inicio/config', 3600000)
  const [tema, cambiarTema] = useTheme(config.data?.theme)
  const cfgAmb = config.data?.ambient_mode
  const minutosInactivo = cfgAmb?.idle_minutes ?? 2
  const ambienteActivo = cfgAmb ? cfgAmb.enabled : true
  useEffect(() => {
    if (!ambienteActivo) { setAmbiente(false); return }
    const tocar = () => { ultimaActividad.current = Date.now() }
    const eventos = ['pointerdown', 'pointermove', 'keydown', 'touchstart']
    eventos.forEach((n) => window.addEventListener(n, tocar, { passive: true }))
    const id = setInterval(() => {
      if (Date.now() - ultimaActividad.current > minutosInactivo * 60000) setAmbiente(true)
    }, 5000)
    return () => { eventos.forEach((n) => window.removeEventListener(n, tocar)); clearInterval(id) }
  }, [ambienteActivo, minutosInactivo])
  const despertar = () => {
    ultimaActividad.current = Date.now()
    setAmbiente(false)
    setVista('hoy')
  }
  // Chrome solo permite pantalla completa tras un toque del usuario
  const alternarPantallaCompleta = () => {
    if (document.fullscreenElement) document.exitFullscreen()
    else document.documentElement.requestFullscreen?.().catch(() => {})
  }

  const salud = useApi('/api/health')
  const eventos = useApi('/api/tablero_vida/eventos', 30000)
  const tareas = useApi('/api/tablero_vida/tareas', 30000)
  const clima = useApi('/api/inicio/clima', 600000)
  const alarmas = useAlarmas(ahora, config.data)

  const listaEventos = eventos.data || []
  const listaTareas = tareas.data || []
  const hoyISO = isoLocal(ahora)
  const eventosHoy = listaEventos.filter((e) => e.inicio.startsWith(hoyISO))

  // Estado de sincronización para la barra superior
  const segundos = eventos.actualizado ? Math.max(0, Math.floor((ahora.getTime() - eventos.actualizado) / 1000)) : null
  const hace = segundos === null ? '' : segundos < 60 ? `${segundos} S` : `${Math.floor(segundos / 60)} MIN`
  const estado = salud.error || eventos.error
    ? { ok: false, texto: salud.error ? 'BACKEND SIN RESPUESTA' : 'SIN SINCRONIZAR' }
    : segundos === null
      ? { ok: true, texto: 'CONECTANDO…' }
      : { ok: true, texto: `SINCRONIZADO HACE ${hace}` + (salud.data?.modo ? ` · ${String(salud.data.modo).toUpperCase()}` : '') }

  // La alarma va por encima de todo, también del modo ambiente
  if (alarmas.activa) {
    return (
      <AlarmScreen
        key={alarmas.activa.id}
        alarma={alarmas.activa}
        umbrales={alarmas.umbrales}
        ventanaMin={alarmas.ventanaMin}
        posponerMin={alarmas.posponerMin}
        onPosponer={() => alarmas.posponer(alarmas.activa.id)}
        onApagar={() => alarmas.apagar(alarmas.activa.id)}
      />
    )
  }

  if (ambiente) {
    return <VistaAmbiente ahora={ahora} eventos={listaEventos} tareas={listaTareas} clima={clima.data} onDespertar={despertar} />
  }

  return (
    <div className="app">
      <TopBar marca="HUB PERSONAL" marcaJp="個人ハブ" vistas={VISTAS} vista={vista} onVista={setVista} estado={estado}>
        <ThemeMenu activo={tema} onCambiar={cambiarTema} />
      </TopBar>
      {vista === 'hoy' && layoutDe(tema) === 'terminal' ? (
        <VistaHoyTerminal
          ahora={ahora}
          eventos={listaEventos}
          tareas={listaTareas}
          clima={clima.data}
          estado={estado}
          umbrales={alarmas.umbrales}
          onToggleFullscreen={alternarPantallaCompleta}
        />
      ) : vista === 'hoy' ? (
        <VistaHoy
          ahora={ahora}
          eventosHoy={eventosHoy}
          eventosError={eventos.error}
          tareas={listaTareas}
          tareasError={tareas.error}
          clima={clima.data}
          climaError={clima.error}
          onToggleFullscreen={alternarPantallaCompleta}
        />
      ) : (
        <VistaSemana ahora={ahora} eventos={listaEventos} tareas={listaTareas} error={eventos.error || tareas.error} />
      )}
    </div>
  )
}
