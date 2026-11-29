import { useEffect, useRef, useState } from 'react'

import { useApi } from './core/useApi.js'
import { useDeslizar, useTablet, vibrar } from './core/tablet.js'
import { useTheme } from './themes/useTheme.js'
import { useAjustes } from './core/useAjustes.js'
import { ponerTema, sonar } from './core/sonidos.js'
import Ajustes from './components/Ajustes/Ajustes.jsx'
import TopBar from './components/TopBar/TopBar.jsx'
import { layoutDe } from './themes/index.js'
import VistaHoy from './modules/inicio/VistaHoy/VistaHoy.jsx'
import VistaHoyTerminal from './modules/inicio/VistaHoyTerminal/VistaHoyTerminal.jsx'
import VistaHoyFlip from './modules/inicio/VistaHoyFlip/VistaHoyFlip.jsx'
import VistaAmbienteFlip from './modules/inicio/VistaAmbienteFlip/VistaAmbienteFlip.jsx'
import VistaHoyPeriodico from './modules/inicio/VistaHoyPeriodico/VistaHoyPeriodico.jsx'
import PaginaPeriodico from './components/PaginaPeriodico/PaginaPeriodico.jsx'
import VistaAmbiente from './modules/inicio/VistaAmbiente/VistaAmbiente.jsx'
import AlarmScreen from './components/AlarmScreen/AlarmScreen.jsx'
import PantallaInicio from './components/PantallaInicio/PantallaInicio.jsx'
import { useAlarmas } from './modules/inicio/alarmas/useAlarmas.js'
import { useRelojes } from './modules/inicio/relojes/useRelojes.js'
import VistaSemana from './modules/tablero_vida/VistaSemana/VistaSemana.jsx'
import VistaSemanaPeriodico from './modules/tablero_vida/VistaSemanaPeriodico/VistaSemanaPeriodico.jsx'
import Correo from './modules/correo/Correo/Correo.jsx'
import Radar from './modules/radar/Radar/Radar.jsx'
import Habilidades from './modules/habilidades/Habilidades/Habilidades.jsx'
import Musica from './modules/musica/Musica/Musica.jsx'
import Rutinas from './modules/rutinas/Rutinas/Rutinas.jsx'
import Habitos from './modules/habitos/Habitos/Habitos.jsx'
import Finanzas from './modules/finanzas/Finanzas/Finanzas.jsx'
import NuevoDialogo from './modules/tablero_vida/Nuevo/NuevoDialogo.jsx'
import { AccionesEvento, AccionesTarea } from './modules/tablero_vida/Nuevo/Acciones.jsx'
import { isoLocal } from './modules/tablero_vida/tareas.js'

// Para añadir una página: una entrada aquí (jp es opcional) y su rama en el render. La rueda se reparte sola.
const VISTAS = [
  { id: 'hoy', label: 'Hoy', jp: '今日' },
  { id: 'semana', label: 'Semana', jp: '週間' },
  { id: 'correo', label: 'Correo', jp: '郵便' },
  { id: 'radar', label: 'Radar', jp: '探索' },
  { id: 'habilidades', label: 'Habilidades', jp: '技能' },
  { id: 'musica', label: 'Música', jp: '音楽' },
  { id: 'rutinas', label: 'Rutinas', jp: '日課' },
  { id: 'habitos', label: 'Hábitos', jp: '習慣' },
  { id: 'finanzas', label: 'Finanzas', jp: '財務' },
]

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
  const irA = (id, paso) => {
    if (id === vista) return
    sonar('ui-deslizar')
    // El lado de entrada sigue el gesto (también al dar la vuelta); desde la rueda, el orden de la lista
    setDir(paso ? (paso > 0 ? 'der' : 'izq') : VISTAS.findIndex((v) => v.id === id) > VISTAS.findIndex((v) => v.id === vista) ? 'der' : 'izq')
    setVista(id)
  }
  // Ciclo: después de la última vuelve la primera, y al revés
  const mover = (paso) => {
    const i = VISTAS.findIndex((v) => v.id === vista) + paso
    irA(VISTAS[(i + VISTAS.length) % VISTAS.length].id, paso)
  }

  // Modo ambiente: tras N minutos sin tocar la pantalla se muestra una vista limpia y tenue
  const [ambiente, setAmbiente] = useState(false)
  const ultimaActividad = useRef(Date.now())
  const relojesOcupados = useRef(false) // un temporizador o pomodoro en marcha mantiene la pantalla a la vista
  const config = useApi('/api/inicio/config', 3600000)
  const [tema, cambiarTema] = useTheme(config.data?.theme)
  const periodico = layoutDe(tema) === 'periodico'
  // El lote de sonidos puede seguir al tema
  useEffect(() => { ponerTema(tema) }, [tema])
  // Sonidos de interfaz (solo suenan si están activados en Ajustes): clic, y casilla o interruptor al activarse o desactivarse
  useEffect(() => {
    const alClic = (e) => {
      const b = e.target.closest?.('button, [role="button"], [role="checkbox"], [role="switch"], [role="radio"], [role="tab"]')
      if (!b || b.disabled) return
      const rol = b.getAttribute('role')
      if (rol === 'checkbox' || rol === 'switch') setTimeout(() => sonar(b.getAttribute('aria-checked') === 'true' ? 'ui-toggle-on' : 'ui-toggle-off'), 0)
      else sonar('ui-clic')
    }
    document.addEventListener('click', alClic, true)
    return () => document.removeEventListener('click', alClic, true)
  }, [])
  // Lo elegido en Ajustes (se recuerda en este dispositivo) manda sobre ambient_mode del YAML
  const ajustes = useAjustes(config.data?.ambient_mode)
  const { ambienteActivo, minutosInactivo } = ajustes
  // Páginas donde no se suspende la pantalla (p. ej. Música, para controlar la reproducción)
  const sinAmbiente = useRef([])
  sinAmbiente.current = ajustes.paginasSinAmbiente
  const vistaActual = useRef(vista)
  vistaActual.current = vista
  useEffect(() => {
    if (!ambienteActivo) { setAmbiente(false); return }
    const tocar = () => { ultimaActividad.current = Date.now() }
    const eventos = ['pointerdown', 'pointermove', 'keydown', 'touchstart']
    eventos.forEach((n) => window.addEventListener(n, tocar, { passive: true }))
    const id = setInterval(() => {
      if (relojesOcupados.current || sinAmbiente.current.includes(vistaActual.current)) return
      if (Date.now() - ultimaActividad.current > minutosInactivo * 60000) setAmbiente(true)
    }, 5000)
    return () => { eventos.forEach((n) => window.removeEventListener(n, tocar)); clearInterval(id) }
  }, [ambienteActivo, minutosInactivo])
  // Al tocar la pantalla suspendida se vuelve a la página donde se estaba (o a Hoy, según Ajustes)
  const despertar = () => {
    ultimaActividad.current = Date.now()
    setAmbiente(false)
    setDir(null)
    if (ajustes.despertarA === 'hoy') setVista('hoy')
  }
  // Una alarma, un temporizador o un pomodoro sí llevan a Hoy: ahí está el aviso con "Detener"
  const irAHoyPorAviso = () => {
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
  // Los hábitos con aviso previo salen como alarma; uno ya hecho hoy no avisa
  const habitos = useApi('/api/habitos/habitos', 60000)
  const hoyHabitos = isoLocal(ahora)
  const fuenteHabitos = (habitos.data?.habitos ?? []).map((h) => ({ id: h.id, hora: h.hora, dias: h.dias, activa: h.hecho !== hoyHabitos, etiqueta: h.nombre, avisoMin: h.avisoMin, ultima: null }))
  const alarmas = useAlarmas(ahora, config.data, relojes.alarmas.lista, fuenteHabitos)
  // Una alarma del reloj que suena a su hora debe callar también al apagarla o posponerla desde la pantalla de alarma
  const callarReloj = (a) => { if (a.origen === 'reloj') relojes.detener('alarma-' + a.origenId) }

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
    if (relojes.sonando.length > 0) irAHoyPorAviso()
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
        onPosponer={() => { callarReloj(alarmas.activa); alarmas.posponer(alarmas.activa.id) }}
        onApagar={() => { callarReloj(alarmas.activa); alarmas.apagar(alarmas.activa.id) }}
      />
    )
  }

  if (ambiente) {
    if (layoutDe(tema) === 'flip') return <VistaAmbienteFlip ahora={ahora} eventos={listaEventos} clima={clima.data} onDespertar={despertar} />
    return <VistaAmbiente ahora={ahora} eventos={listaEventos} tareas={listaTareas} clima={clima.data} onDespertar={despertar} />
  }

  return (
    <div className="app" {...deslizar}>
      <TopBar vistas={VISTAS} vista={vista} onVista={(id) => irA(id)} estado={estado} accion={['correo', 'radar', 'habilidades', 'musica', 'rutinas', 'habitos', 'finanzas'].includes(vista) ? undefined : { label: 'Nuevo', onClick: () => setDialogo({ tipo: 'nuevo' }) }}>
        <Ajustes tema={tema} onCambiarTema={cambiarTema} acciones={acciones} ajustes={ajustes} vistas={VISTAS} />
      </TopBar>
      <div className={`vista vista--${vista}` + (dir ? ` vista--${dir}` : '')} key={vista}>
      <PaginaPeriodico activo={periodico && vista !== 'hoy'} vistas={VISTAS} vista={vista} onIr={irA}>
      {vista === 'hoy' && layoutDe(tema) === 'flip' ? (
        <VistaHoyFlip
          ahora={ahora}
          relojes={relojes}
          eventosHoy={eventosHoy}
          eventosError={eventos.error}
          tareas={listaTareas}
          tareasError={tareas.error}
          clima={clima.data}
          umbrales={alarmas.umbrales}
          onCompletar={(tarea) => setDialogo({ tipo: 'tarea', tarea })}
          onEvento={(evento) => setDialogo({ tipo: 'evento', evento })}
        />
      ) : vista === 'hoy' && periodico ? (
        <VistaHoyPeriodico
          ahora={ahora}
          relojes={relojes}
          eventosHoy={eventosHoy}
          eventosError={eventos.error}
          tareas={listaTareas}
          tareasError={tareas.error}
          clima={clima.data}
          estado={estado}
          umbrales={alarmas.umbrales}
          vistas={VISTAS}
          vista={vista}
          onIr={irA}
          onCompletar={(tarea) => setDialogo({ tipo: 'tarea', tarea })}
          onEvento={(evento) => setDialogo({ tipo: 'evento', evento })}
        />
      ) : vista === 'hoy' && layoutDe(tema) === 'terminal' ? (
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
      ) : vista === 'semana' && periodico ? (
        <VistaSemanaPeriodico
          ahora={ahora}
          eventos={listaEventos}
          tareas={listaTareas}
          error={eventos.error || tareas.error}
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
      ) : vista === 'radar' ? (
        <Radar ahora={ahora} />
      ) : vista === 'habilidades' ? (
        <Habilidades />
      ) : vista === 'musica' ? (
        <Musica />
      ) : vista === 'rutinas' ? (
        <Rutinas ahora={ahora} />
      ) : vista === 'habitos' ? (
        <Habitos ahora={ahora} onCambio={habitos.recargar} />
      ) : (
        <Finanzas />
      )}
      </PaginaPeriodico>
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
