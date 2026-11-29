import { useCallback, useEffect, useRef, useState } from 'react'
import { vibrar } from '../../../core/tablet.js'
import { sonar } from './sonido.js'
import { DIAS } from '../../../core/fechas.js'
import { dos, duracionTexto } from './formato.js'

const KEY = 'hub.relojes.v1'
const MIN = 60000
const POSPONER_MIN = 5

export const POMO_DEFECTO = { enfoque: 25, corto: 5, largo: 15, ciclos: 4 }
export const ZONAS_INICIALES = ['Asia/Tokyo', 'Europe/London', 'Europe/Madrid', 'America/New_York']

export const duracionFase = (fase, cfg) => cfg[fase] * MIN

const defecto = () => ({
  alarmas: [],
  zonas: ZONAS_INICIALES,
  crono: { inicio: null, acumulado: 0, vueltas: [] },
  temp: { duracion: 5 * MIN, estado: 'quieto', finEn: null, restante: 5 * MIN },
  pomo: { fase: 'enfoque', estado: 'quieto', finEn: null, restante: POMO_DEFECTO.enfoque * MIN, hechos: 0, cfg: POMO_DEFECTO },
})

/** Lee lo guardado y lo mezcla con los valores por defecto; un dato dañado no rompe la app. */
function cargar() {
  const base = defecto()
  try {
    const g = JSON.parse(localStorage.getItem(KEY))
    if (!g || typeof g !== 'object') return base
    return {
      alarmas: Array.isArray(g.alarmas) ? g.alarmas : base.alarmas,
      zonas: Array.isArray(g.zonas) ? g.zonas : base.zonas,
      crono: { ...base.crono, ...g.crono, vueltas: Array.isArray(g.crono?.vueltas) ? g.crono.vueltas : [] },
      temp: { ...base.temp, ...g.temp },
      pomo: { ...base.pomo, ...g.pomo, cfg: { ...POMO_DEFECTO, ...g.pomo?.cfg } },
    }
  } catch {
    return base
  }
}

const idNuevo = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
export const claveMinuto = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())} ${dos(d.getHours())}:${dos(d.getMinutes())}`

/** Texto de los días de una alarma: "Una vez", "Cada día", "Lun a vie", "Lun, mié" */
export function diasTexto(dias) {
  if (!dias.length) return 'Una vez'
  if (dias.length === 7) return 'Cada día'
  const orden = [1, 2, 3, 4, 5, 6, 0].filter((d) => dias.includes(d))
  const corto = (d) => DIAS[d].slice(0, 3)
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
  if (orden.join() === '1,2,3,4,5') return 'Lun a vie'
  if (orden.join() === '6,0') return 'Fin de semana'
  return orden.map((d) => cap(corto(d))).join(', ')
}

/** Próxima vez que sonará una alarma (Date) o null. */
export function proximaVez(alarma, desde) {
  if (!alarma.activa) return null
  const [h, m] = alarma.hora.split(':').map(Number)
  for (let d = 0; d <= 7; d++) {
    const c = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate() + d, h, m, 0, 0)
    if (c <= desde) continue
    if (alarma.dias.length && !alarma.dias.includes(c.getDay())) continue
    return c
  }
  return null
}

/**
 * Estado y lógica de los relojes: alarmas, hora mundial, cronómetro, temporizador y pomodoro.
 *
 * Todo se guarda con marcas de tiempo absolutas (cuándo empezó, cuándo termina), nunca contando
 * ticks: así sobreviven a cambiar de cara, a que la pestaña duerma y a recargar la página.
 * Un solo "motor" (cada 250 ms) decide cuándo suena algo, esté la cara visible o no.
 * Solo avisa mientras la app está abierta: una web instalada no puede despertarse sola.
 */
export function useRelojes({ vibracion = true } = {}) {
  const [s, setS] = useState(cargar)
  const sRef = useRef(s)
  const [sonando, setSonando] = useState([])
  const sonandoRef = useRef([])
  const paradores = useRef(new Map())
  const pospuestas = useRef([])
  const vibracionRef = useRef(vibracion)
  vibracionRef.current = vibracion

  const commit = useCallback((fn) => {
    const nuevo = fn(sRef.current)
    if (nuevo === sRef.current) return
    sRef.current = nuevo
    setS(nuevo)
  }, [])

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(s)) } catch {}
  }, [s])

  // --- Avisos ---
  const sacar = useCallback((id) => {
    paradores.current.get(id)?.()
    paradores.current.delete(id)
    sonandoRef.current = sonandoRef.current.filter((a) => a.id !== id)
    setSonando(sonandoRef.current)
  }, [])

  const avisar = useCallback((aviso) => {
    if (sonandoRef.current.some((a) => a.id === aviso.id)) return
    paradores.current.set(aviso.id, aviso.silencioso ? () => {} : sonar(aviso.tipo))
    if (vibracionRef.current) vibrar([300, 150, 300, 150, 600])
    sonandoRef.current = [...sonandoRef.current, aviso]
    setSonando(sonandoRef.current)
  }, [])

  const detener = useCallback((id) => sacar(id), [sacar])

  const posponer = useCallback((id) => {
    const a = sonandoRef.current.find((x) => x.id === id)
    sacar(id)
    if (a?.alarmaId) pospuestas.current.push({ alarmaId: a.alarmaId, vuelveEn: Date.now() + POSPONER_MIN * MIN })
  }, [sacar])

  // --- Motor ---
  useEffect(() => {
    const id = setInterval(() => {
      const ahora = Date.now()
      const f = new Date(ahora)
      const st = sRef.current

      // Alarmas
      const clave = claveMinuto(f)
      let alarmas = st.alarmas
      st.alarmas.forEach((a) => {
        if (!a.activa || a.ultima === clave) return
        if (a.hora !== `${dos(f.getHours())}:${dos(f.getMinutes())}`) return
        if (a.dias.length && !a.dias.includes(f.getDay())) return
        alarmas = alarmas.map((x) => (x.id === a.id ? { ...x, ultima: clave, activa: a.dias.length > 0 } : x))
        avisar({ id: 'alarma-' + a.id, alarmaId: a.id, tipo: 'alarma', titulo: a.etiqueta || 'Alarma', detalle: a.hora, silencioso: a.avisoMin > 0 })
      })
      // Aplazadas
      pospuestas.current = pospuestas.current.filter((p) => {
        if (ahora < p.vuelveEn) return true
        const a = st.alarmas.find((x) => x.id === p.alarmaId)
        if (a) avisar({ id: 'alarma-' + a.id, alarmaId: a.id, tipo: 'alarma', titulo: a.etiqueta || 'Alarma', detalle: a.hora, silencioso: a.avisoMin > 0 })
        return false
      })

      // Temporizador
      let temp = st.temp
      if (temp.estado === 'corriendo' && ahora >= temp.finEn) {
        temp = { ...temp, estado: 'fin', finEn: null, restante: 0 }
        avisar({ id: 'temporizador', tipo: 'temporizador', titulo: 'Temporizador terminado', detalle: `De ${duracionTexto(temp.duracion)}` })
      }

      // Pomodoro: al acabar una fase se prepara la siguiente, sin empezarla sola
      let pomo = st.pomo
      if (pomo.estado === 'corriendo' && ahora >= pomo.finEn) {
        const { cfg } = pomo
        let fase = pomo.fase
        let hechos = pomo.hechos
        let titulo
        if (fase === 'enfoque') {
          hechos += 1
          fase = hechos >= cfg.ciclos ? 'largo' : 'corto'
          titulo = fase === 'largo' ? 'Enfoque terminado · descanso largo' : 'Enfoque terminado · toca descansar'
        } else {
          if (fase === 'largo') hechos = 0
          fase = 'enfoque'
          titulo = 'Descanso terminado · a enfocar'
        }
        pomo = { ...pomo, fase, hechos, estado: 'quieto', finEn: null, restante: duracionFase(fase, cfg) }
        avisar({ id: 'pomodoro', tipo: 'pomodoro', titulo, detalle: `Siguiente: ${duracionTexto(duracionFase(fase, cfg))}` })
      }

      if (alarmas !== st.alarmas || temp !== st.temp || pomo !== st.pomo) {
        commit((p) => ({ ...p, alarmas, temp, pomo }))
      }
    }, 250)
    return () => clearInterval(id)
  }, [avisar, commit])

  // Al desmontar, callar
  useEffect(() => () => { paradores.current.forEach((p) => p()); paradores.current.clear() }, [])

  // --- Alarmas ---
  const alarmas = {
    lista: s.alarmas,
    guardar: (a) => commit((p) => {
      const existe = p.alarmas.some((x) => x.id === a.id)
      const nueva = { ...a, id: a.id || idNuevo(), ultima: null }
      return { ...p, alarmas: existe ? p.alarmas.map((x) => (x.id === a.id ? nueva : x)) : [...p.alarmas, nueva] }
    }),
    borrar: (id) => commit((p) => ({ ...p, alarmas: p.alarmas.filter((x) => x.id !== id) })),
    alternar: (id) => commit((p) => ({ ...p, alarmas: p.alarmas.map((x) => (x.id === id ? { ...x, activa: !x.activa, ultima: null } : x)) })),
  }

  // --- Hora mundial ---
  const mundial = {
    zonas: s.zonas,
    alternar: (zona) => commit((p) => ({ ...p, zonas: p.zonas.includes(zona) ? p.zonas.filter((z) => z !== zona) : [...p.zonas, zona] })),
  }

  // --- Cronómetro ---
  const crono = {
    ...s.crono,
    alternar: () => commit((p) => {
      const c = p.crono
      const ahora = Date.now()
      return { ...p, crono: c.inicio ? { ...c, acumulado: c.acumulado + (ahora - c.inicio), inicio: null } : { ...c, inicio: ahora } }
    }),
    vuelta: () => commit((p) => {
      const c = p.crono
      if (!c.inicio) return p
      const total = c.acumulado + (Date.now() - c.inicio)
      const previo = c.vueltas[0]?.total ?? 0
      return { ...p, crono: { ...c, vueltas: [{ total, parcial: total - previo }, ...c.vueltas] } }
    }),
    reiniciar: () => commit((p) => ({ ...p, crono: { inicio: null, acumulado: 0, vueltas: [] } })),
  }

  // --- Temporizador ---
  const temp = {
    ...s.temp,
    fijar: (ms) => commit((p) => (p.temp.estado === 'corriendo' || p.temp.estado === 'pausa' ? p : { ...p, temp: { ...p.temp, estado: 'quieto', duracion: ms, restante: ms } })),
    iniciar: () => commit((p) => {
      const t = p.temp
      const restante = t.estado === 'pausa' ? t.restante : t.duracion
      if (restante <= 0) return p
      return { ...p, temp: { ...t, estado: 'corriendo', restante, finEn: Date.now() + restante } }
    }),
    pausar: () => commit((p) => {
      const t = p.temp
      if (t.estado !== 'corriendo') return p
      return { ...p, temp: { ...t, estado: 'pausa', restante: Math.max(0, t.finEn - Date.now()), finEn: null } }
    }),
    cancelar: () => { sacar('temporizador'); commit((p) => ({ ...p, temp: { ...p.temp, estado: 'quieto', finEn: null, restante: p.temp.duracion } })) },
  }

  // --- Pomodoro ---
  const pomo = {
    ...s.pomo,
    iniciar: () => commit((p) => {
      const q = p.pomo
      const restante = q.estado === 'pausa' ? q.restante : duracionFase(q.fase, q.cfg)
      return { ...p, pomo: { ...q, estado: 'corriendo', restante, finEn: Date.now() + restante } }
    }),
    pausar: () => commit((p) => {
      const q = p.pomo
      if (q.estado !== 'corriendo') return p
      return { ...p, pomo: { ...q, estado: 'pausa', restante: Math.max(0, q.finEn - Date.now()), finEn: null } }
    }),
    saltar: () => { sacar('pomodoro'); commit((p) => {
      const q = p.pomo
      // Saltar un enfoque no cuenta como pomodoro hecho
      const fase = q.fase === 'enfoque' ? 'corto' : 'enfoque'
      return { ...p, pomo: { ...q, fase, estado: 'quieto', finEn: null, restante: duracionFase(fase, q.cfg), hechos: q.fase === 'largo' ? 0 : q.hechos } }
    }) },
    reiniciar: () => { sacar('pomodoro'); commit((p) => ({ ...p, pomo: { ...p.pomo, fase: 'enfoque', estado: 'quieto', finEn: null, hechos: 0, restante: duracionFase('enfoque', p.pomo.cfg) } })) },
    configurar: (cfg) => commit((p) => {
      const q = p.pomo
      const nueva = { ...q.cfg, ...cfg }
      return { ...p, pomo: { ...q, cfg: nueva, restante: q.estado === 'quieto' ? duracionFase(q.fase, nueva) : q.restante } }
    }),
  }

  return {
    alarmas, mundial, crono, temp, pomo,
    sonando, detener, posponer,
    // Con un temporizador o pomodoro en marcha, la pantalla no pasa al modo ambiente
    ocupado: s.temp.estado === 'corriendo' || s.pomo.estado === 'corriendo' || sonando.length > 0,
    posponerMin: POSPONER_MIN,
  }
}
