import { useState } from 'react'
import Sheet from '../../../../components/Sheet/Sheet.jsx'
import SegmentDisplay from '../../../../components/SegmentDisplay/SegmentDisplay.jsx'
import { Boton, Cabecera, Icono } from '../piezas.jsx'
import { dos } from '../formato.js'

export const CIUDADES = [
  ['America/Mexico_City', 'Ciudad de México'], ['America/Bogota', 'Bogotá'], ['America/Lima', 'Lima'],
  ['America/Santiago', 'Santiago'], ['America/Argentina/Buenos_Aires', 'Buenos Aires'], ['America/Sao_Paulo', 'São Paulo'],
  ['America/New_York', 'Nueva York'], ['America/Chicago', 'Chicago'], ['America/Los_Angeles', 'Los Ángeles'],
  ['Atlantic/Reykjavik', 'Reikiavik'], ['Europe/London', 'Londres'], ['Europe/Madrid', 'Madrid'], ['Europe/Paris', 'París'],
  ['Europe/Berlin', 'Berlín'], ['Europe/Moscow', 'Moscú'], ['Africa/Cairo', 'El Cairo'], ['Africa/Johannesburg', 'Johannesburgo'],
  ['Asia/Dubai', 'Dubái'], ['Asia/Kolkata', 'Bombay'], ['Asia/Shanghai', 'Shanghái'], ['Asia/Seoul', 'Seúl'],
  ['Asia/Tokyo', 'Tokio'], ['Australia/Sydney', 'Sídney'], ['Pacific/Auckland', 'Auckland'],
]
const NOMBRE = Object.fromEntries(CIUDADES)

const formatos = new Map()
/** Hora de pared de una zona como Date.UTC (para restar y comparar sin lidiar con husos) */
function horaDe(zona, instante) {
  let f = formatos.get(zona)
  if (!f) {
    f = new Intl.DateTimeFormat('en-GB', { timeZone: zona, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
    formatos.set(zona, f)
  }
  const p = Object.fromEntries(f.formatToParts(instante).map((x) => [x.type, Number(x.value)]))
  return { h: p.hour, m: p.minute, dia: Date.UTC(p.year, p.month - 1, p.day), pared: Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) }
}

function dato(zona, ahora) {
  const local = Intl.DateTimeFormat().resolvedOptions().timeZone
  const z = horaDe(zona, ahora)
  const l = horaDe(local, ahora)
  const dif = Math.round((z.pared - l.pared) / 60000) // minutos respecto a este dispositivo
  const dias = Math.round((z.dia - l.dia) / 86400000)
  const abs = Math.abs(dif)
  const horas = Math.floor(abs / 60)
  const min = abs % 60
  const desfase = dif === 0 ? 'Misma hora' : `${dif > 0 ? '+' : '−'}${horas}${min ? `:${dos(min)}` : ''} h`
  return { hora: `${dos(z.h)}:${dos(z.m)}`, dia: dias === 0 ? 'Hoy' : dias === 1 ? 'Mañana' : 'Ayer', desfase }
}

function Ciudades({ zonas, onAlternar, onCerrar }) {
  return (
    <Sheet titulo="Ciudades" onCerrar={onCerrar} ancho="40rem">
      <div className="sheet__chips" role="group" aria-label="Ciudades en la hora mundial">
        {CIUDADES.map(([id, nombre]) => (
          <button key={id} type="button" role="checkbox" aria-checked={zonas.includes(id)} className="sheet__chip" onClick={() => onAlternar(id)}>{nombre}</button>
        ))}
      </div>
      <div className="sheet__acciones">
        <button type="button" className="sheet__boton sheet__boton--pri" onClick={onCerrar}>Listo</button>
      </div>
    </Sheet>
  )
}

export default function Mundial({ relojes, ahora, kanji, nombre }) {
  const [abierto, setAbierto] = useState(false)
  const { zonas, alternar } = relojes.mundial
  const instante = new Date(ahora)

  return (
    <div className="rm__cuerpo">
      <Cabecera kanji={kanji} nombre={nombre} derecha={`${zonas.length} ${zonas.length === 1 ? 'ciudad' : 'ciudades'}`} />

      <ul className="rm__zonas" aria-label="Hora en otras ciudades">
        {zonas.length === 0 && <li className="rm__vacio">Añade una ciudad para ver su hora</li>}
        {zonas.map((z) => {
          const d = dato(z, instante)
          return (
            <li key={z} className="rm__zona">
              <div className="rm__zona-nom">
                <span className="rm__zona-ciudad">{NOMBRE[z] ?? z}</span>
                <span className="rm__zona-dif">{d.dia} · {d.desfase}</span>
              </div>
              <SegmentDisplay value={d.hora} size="var(--rm-zona)" gap={0.08} label={`${NOMBRE[z] ?? z}: ${d.hora}`} />
            </li>
          )
        })}
      </ul>

      <div className="rm__controles">
        <Boton variante="pri" onClick={() => setAbierto(true)}><Icono nombre="ciudades" /> Ciudades</Boton>
      </div>

      {abierto && <Ciudades zonas={zonas} onAlternar={alternar} onCerrar={() => setAbierto(false)} />}
    </div>
  )
}
