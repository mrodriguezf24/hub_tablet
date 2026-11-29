import { useState } from 'react'
import Sheet from '../../../../components/Sheet/Sheet.jsx'
import Rueda from '../../../../components/Rueda/Rueda.jsx'
import SegmentDisplay from '../../../../components/SegmentDisplay/SegmentDisplay.jsx'
import { DIAS } from '../../../../core/fechas.js'
import { Boton, Cabecera, Icono } from '../piezas.jsx'
import { dos, faltaTexto } from '../formato.js'
import { diasTexto, proximaVez } from '../useRelojes.js'

// Lunes primero; la letra es la inicial del día (X = miércoles, para no confundirla con M)
const SEMANA = [{ d: 1, l: 'L' }, { d: 2, l: 'M' }, { d: 3, l: 'X' }, { d: 4, l: 'J' }, { d: 5, l: 'V' }, { d: 6, l: 'S' }, { d: 0, l: 'D' }]

const AVISOS = [0, 5, 10, 15, 30]

function Editor({ inicial, onGuardar, onBorrar, onCerrar }) {
  const [h0, m0] = inicial.hora.split(':').map(Number)
  const [h, setH] = useState(h0)
  const [m, setM] = useState(m0)
  const [dias, setDias] = useState(inicial.dias)
  const [etiqueta, setEtiqueta] = useState(inicial.etiqueta)
  const [aviso, setAviso] = useState(inicial.avisoMin ?? 0)
  const alternar = (d) => setDias((a) => (a.includes(d) ? a.filter((x) => x !== d) : [...a, d]))

  return (
    <Sheet titulo={inicial.id ? 'Editar alarma' : 'Nueva alarma'} onCerrar={onCerrar} ancho="30rem">
      <div className="rm__ruedas rm__ruedas--sheet" role="group" aria-label="Hora">
        <Rueda valor={h} min={0} max={23} etiqueta="Hora" onCambiar={setH} />
        <span className="rm__dospuntos" aria-hidden="true">:</span>
        <Rueda valor={m} min={0} max={59} etiqueta="Minutos" onCambiar={setM} />
      </div>

      <div className="sheet__grupo">
        <span className="sheet__etiqueta">REPETIR</span>
        <div className="sheet__chips" role="group" aria-label="Días">
          {SEMANA.map(({ d, l }) => (
            <button key={d} type="button" role="checkbox" aria-checked={dias.includes(d)} aria-label={DIAS[d]} className="sheet__chip rm__dia" onClick={() => alternar(d)}>{l}</button>
          ))}
        </div>
        <p className="sheet__nota">{diasTexto(dias)}</p>
      </div>

      <div className="sheet__grupo">
        <span className="sheet__etiqueta">AVISO PREVIO</span>
        <div className="sheet__chips" role="radiogroup" aria-label="Aviso previo">
          {AVISOS.map((min) => (
            <button key={min} type="button" role="radio" aria-checked={aviso === min} className="sheet__chip" onClick={() => setAviso(min)}>
              {min === 0 ? 'Sin aviso' : `${min} min`}
            </button>
          ))}
        </div>
        <p className="sheet__nota">{aviso === 0 ? 'Solo suena a su hora.' : `Sale la pantalla de alarma ${aviso} min antes y sube de nivel hasta la hora.`}</p>
      </div>

      <div className="sheet__grupo">
        <label className="sheet__etiqueta" htmlFor="alarma-etiqueta">NOMBRE (OPCIONAL)</label>
        <input id="alarma-etiqueta" className="sheet__campo" value={etiqueta} maxLength={40} placeholder="Despertar" onChange={(e) => setEtiqueta(e.target.value)} />
      </div>

      <div className="sheet__acciones">
        {inicial.id && <button type="button" className="sheet__boton sheet__boton--peligro" onClick={onBorrar}>Eliminar</button>}
        <button type="button" className="sheet__boton sheet__boton--sec" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="sheet__boton sheet__boton--pri" onClick={() => onGuardar({ ...inicial, hora: `${dos(h)}:${dos(m)}`, dias, etiqueta: etiqueta.trim(), avisoMin: aviso, activa: true })}>
          Guardar
        </button>
      </div>
    </Sheet>
  )
}

/** "hoy", "mañana" o el día de la semana */
function cuando(fecha, ahora) {
  const dia = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
  const dif = Math.round((dia(fecha) - dia(ahora)) / 86400000)
  return dif === 0 ? 'hoy' : dif === 1 ? 'mañana' : DIAS[fecha.getDay()]
}

export default function Alarma({ relojes, ahora, kanji, nombre }) {
  const a = relojes.alarmas
  const [editando, setEditando] = useState(null)

  // La próxima en sonar de todas las activas
  const proximas = a.lista.map((x) => ({ x, cuando: proximaVez(x, ahora) })).filter((p) => p.cuando)
  const siguiente = proximas.sort((p, q) => p.cuando - q.cuando)[0]
  const activas = a.lista.filter((x) => x.activa).length

  const nueva = () => setEditando({ id: null, hora: '07:00', dias: [], etiqueta: '', activa: true })
  const lista = [...a.lista].sort((p, q) => p.hora.localeCompare(q.hora))

  return (
    <div className="rm__cuerpo">
      <Cabecera kanji={kanji} nombre={nombre} derecha={siguiente ? `Suena en ${faltaTexto(siguiente.cuando - ahora)}` : activas ? '' : 'Sin alarmas activas'} />

      <div className="rm__medio">
        <div className="rm__proxima">
          <SegmentDisplay value={siguiente ? siguiente.x.hora : '--:--'} size="var(--rm-cifra)" gap={0.07} label={siguiente ? `Próxima alarma ${siguiente.x.hora}` : 'Sin próxima alarma'} />
          <span className="rm__proxima-txt">
            {siguiente ? <>{cuando(siguiente.cuando, ahora)}{siguiente.x.etiqueta ? ` · ${siguiente.x.etiqueta}` : ''}</> : 'Crea una para empezar'}
          </span>
        </div>

        <ul className="rm__alarmas" aria-label="Alarmas">
          {lista.length === 0 && <li className="rm__vacio">No hay alarmas</li>}
          {lista.map((x) => (
            <li key={x.id} className={'rm__alarma' + (x.activa ? '' : ' is-off')}>
              <button type="button" className="rm__alarma-cuerpo" onClick={() => setEditando(x)} aria-label={`Editar alarma de las ${x.hora}`}>
                <span className="rm__alarma-hora">{x.hora}</span>
                <span className="rm__alarma-txt">{x.etiqueta ? `${x.etiqueta} · ` : ''}{diasTexto(x.dias)}{x.avisoMin > 0 ? ` · aviso ${x.avisoMin} min` : ''}</span>
              </button>
              <button type="button" role="switch" aria-checked={x.activa} aria-label={`Alarma de las ${x.hora}`} className="rm__interruptor" onClick={() => a.alternar(x.id)}>
                <span className="rm__perilla" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="rm__controles">
        <Boton variante="pri" onClick={nueva}><Icono nombre="mas" /> Nueva alarma</Boton>
      </div>

      {editando && (
        <Editor
          inicial={editando}
          onCerrar={() => setEditando(null)}
          onGuardar={(v) => { a.guardar(v); setEditando(null) }}
          onBorrar={() => { a.borrar(editando.id); setEditando(null) }}
        />
      )}
    </div>
  )
}
