import { useEffect, useRef, useState } from 'react'

import { useApi } from './core/useApi.js'
import { useDeslizar, useTablet, vibrar } from './core/tablet.js'
import { useTheme } from './themes/useTheme.js'
import ThemeMenu from './themes/ThemeMenu/ThemeMenu.jsx'
import TopBar from './components/TopBar/TopBar.jsx'
import { layoutDe } from './themes/index.js'
import VistaHoy from './modules/inicio/VistaHoy/VistaHoy.jsx'
import VistaHoyTerminal from './modules/inicio/VistaHoyTerminal/VistaHoyTerminal.jsx'
import VistaAmbiente from './modules/inicio/VistaAmbiente/VistaAmbiente.jsx'
import AlarmScreen from './components/AlarmScreen/AlarmScreen.jsx'
import PantallaInicio from './components/PantallaInicio/PantallaInicio.jsx'
import { useAlarmas } from './modules/inicio/alarmas/useAlarmas.js'
import { useRelojes } from './modules/inicio/relojes/useRelojes.js'
import VistaSemana from './modules/tablero_vida/VistaSemana/VistaSemana.jsx'
import Correo from './modules/correo/Correo/Correo.jsx'
import Rutinas from './modules/rutinas/Rutinas/Rutinas.jsx'
import Finanzas from './modules/finanzas/Finanzas/Finanzas.jsx'
import NuevoDialogo from './modules/tablero_vida/Nuevo/NuevoDialogo.jsx'
import { AccionesEvento, AccionesTarea } from './modules/tablero_vida/Nuevo/Acciones.jsx'
import { isoLocal } from './modules/tablero_vida/tareas.js'

const VISTAS = [{ id: 'hoy', label: 'Hoy' }, { id: 'semana', label: 'Semana' }, { id: 'correo', label: 'Correo' }, { id: 'rutinas', label: 'Rutinas' }, { id: 'finanzas', label: 'Finanzas' }]

export default function App() {
  const [ahora, setAhora] = useState(new Date())
  useEffect(() => {
    const id = setInterval(() => setAhora(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  const [vista, setVista] = useState('hoy')
  // null | { tipo: 'nuevo' } | { tipo: 'tarea', tarea } | { tipo: 'evento', evento } | { tipo: 'editar', inicial }
  const [dialogo, setDialogo] = useState(null)
  const cerrarDialogo = () => setDialogo(null)
  // Tras guardar, eliminar o completar: pedir los datos otra vez y cerrar
  const alTerminar = () => { eventos.recargar(); tareas.recargar(); setDialogo(null) }
  const [dir, setDir] = useState(null) // de qué lado entra la vista nueva: 'izq' | 'der'
  const irA = (id) => {
    if (id === vista) return
    setDir(VISTAS.findIndex((v) => v.id === id) > VISTAS.findIndex((v) => v.id === vista) ? 'der' : 'izq')
    setVista(id)
  }
  const mover = (paso) => {
    const i = VISTAS.findIndex((v) => v.id === vista) + paso
    if (VISTAS[i]) irA(VISTAS[i].id)
  }

  // Modo ambiente: tras N minutos sin tocar la pantalla se muestra una vista limpia y tenue
  const [ambiente, setAmbiente] = useState(false)
  const ultimaActividad = useRef(Date.now())
  const relojesOcupados = useRef(false) // un temporizador o pomodoro en marcha mantiene la pantalla a la vista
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
      if (!relojesOcupados.current && Date.now() - ultimaActividad.current > minutosInactivo * 60000) setAmbiente(true)
    }, 5000)
    return () => { eventos.forEach((n) => window.removeEventListener(n, tocar)); clearInterval(id) }
  }, [ambienteActivo, minutosInactivo])
  const despertar = () => {
    ultimaActividad.current = Date.now()
    setAmbiente(false)
    setDir(null)
    setVista('hoy')
  }

  // Funciones de tablet: pantalla completa, pantalla encendida, vibración y deslizar entre vistas
  const tablet = useTablet(config.data?.tablet)
  const relojes = useRelojes({ vibracion: tablet.vibracion })
  relojesOcupados.current = relojes.ocupado
  const deslizar = useDeslizar({
    activo: config.data?.tablet?.swipe_navigation !== false,
    onIzquierda: () => mover(1),
    onDerecha: () => mover(-1),
  })
  const acciones = [
    { id: 'completa', label: 'Pantalla completa', activo: tablet.completa, onElegir: tablet.alternarCompleta },
    {
      id: 'encendida',
      label: 'Pantalla siempre encendida',
      nota: tablet.wakeDisponible ? undefined : 'Requiere HTTPS',
      activo: tablet.mantener && tablet.wakeDisponible,
      disabled: !tablet.wakeDisponible,
      onElegir: () => tablet.setMantener(!tablet.mantener),
    },
    { id: 'vibracion', label: 'Vibración al tocar', activo: tablet.vibracion, onElegir: () => tablet.setVibracion(!tablet.vibracion) },
    // Una app instalada abre a pantalla completa sin ningún toque; el navegador solo la ofrece con HTTPS
    ...(tablet.esApp
      ? []
      : tablet.instalable
        ? [{ id: 'instalar', tipo: 'accion', label: 'Instalar como app', nota: 'Se abre a pantalla completa', onElegir: tablet.instalar }]
        : !tablet.seguro
          ? [{ id: 'instalar', tipo: 'accion', label: 'Instalar como app', nota: 'Requiere HTTPS', disabled: true, onElegir: () => {} }]
          : []),
  ]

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

  // Al sonar una alarma, el dispositivo vibra (si la vibración está activada)
  useEffect(() => {
    if (alarmas.activa && tablet.vibracion) vibrar([300, 150, 300, 150, 600])
  }, [alarmas.activa?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Cuando suena una alarma, un temporizador o un pomodoro, se sale del modo ambiente y se vuelve a Hoy,
  // que es donde está el aviso con "Detener"
  useEffect(() => {
    if (relojes.sonando.length > 0) despertar()
  }, [relojes.sonando.length]) // eslint-disable-line react-hooks/exhaustive-deps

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
    <div className="app" {...deslizar}>
      <TopBar marca="HUB PERSONAL" marcaJp="個人ハブ" vistas={VISTAS} vista={vista} onVista={irA} estado={estado} accion={['correo', 'rutinas', 'finanzas'].includes(vista) ? undefined : { label: 'Nuevo', onClick: () => setDialogo({ tipo: 'nuevo' }) }}>
        <ThemeMenu activo={tema} onCambiar={cambiarTema} acciones={acciones} />
      </TopBar>
      <div className={'vista' + (dir ? ` vista--${dir}` : '')} key={vista}>
      {vista === 'hoy' && layoutDe(tema) === 'terminal' ? (
        <VistaHoyTerminal
          ahora={ahora}
          relojes={relojes}
          eventos={listaEventos}
          tareas={listaTareas}
          clima={clima.data}
          estado={estado}
          umbrales={alarmas.umbrales}
        />
      ) : vista === 'hoy' ? (
        <VistaHoy
          ahora={ahora}
          relojes={relojes}
          eventosHoy={eventosHoy}
          eventosError={eventos.error}
          tareas={listaTareas}
          tareasError={tareas.error}
          clima={clima.data}
          climaError={clima.error}
          onCompletar={(tarea) => setDialogo({ tipo: 'tarea', tarea })}
          onEvento={(evento) => setDialogo({ tipo: 'evento', evento })}
        />
      ) : vista === 'semana' ? (
        <VistaSemana
          ahora={ahora}
          eventos={listaEventos}
          tareas={listaTareas}
          error={eventos.error || tareas.error}
          onCompletar={(tarea) => setDialogo({ tipo: 'tarea', tarea })}
          onEvento={(evento) => setDialogo({ tipo: 'evento', evento })}
        />
      ) : vista === 'correo' ? (
        <Correo ahora={ahora} />
      ) : vista === 'rutinas' ? (
        <Rutinas ahora={ahora} />
      ) : (
        <Finanzas />
      )}
      </div>

      {tablet.inicioPendiente && <PantallaInicio />}
      {dialogo?.tipo === 'nuevo' && (
        <NuevoDialogo onCerrar={cerrarDialogo} onGuardado={alTerminar} />
      )}
      {dialogo?.tipo === 'tarea' && (
        <AccionesTarea
          tarea={dialogo.tarea}
          onCerrar={cerrarDialogo}
          onEditar={() => setDialogo({ tipo: 'editar', inicial: { tipo: 'tarea', tarea: dialogo.tarea } })}
          onTerminado={alTerminar}
        />
      )}
      {dialogo?.tipo === 'evento' && (
        <AccionesEvento
          evento={dialogo.evento}
          onCerrar={cerrarDialogo}
          onEditar={() => setDialogo({ tipo: 'editar', inicial: { tipo: 'evento', evento: dialogo.evento } })}
          onTerminado={alTerminar}
        />
      )}
      {dialogo?.tipo === 'editar' && (
        <NuevoDialogo inicial={dialogo.inicial} onCerrar={cerrarDialogo} onGuardado={alTerminar} />
      )}
    </div>
  )
}
