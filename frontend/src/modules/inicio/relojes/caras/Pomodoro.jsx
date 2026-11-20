import { useState } from 'react'
import Sheet from '../../../../components/Sheet/Sheet.jsx'
import { useAhoraMs } from '../../../../core/useAhoraMs.js'
import { Boton, Cabecera, Celdas, Cifras, Icono } from '../piezas.jsx'
import { alSegundo, cifras } from '../formato.js'
import { POMO_DEFECTO, duracionFase } from '../useRelojes.js'

const FASES = {
  enfoque: { nombre: 'Enfoque', kanji: '集中' },
  corto: { nombre: 'Descanso', kanji: '休憩' },
  largo: { nombre: 'Descanso largo', kanji: '長休' },
}

function Paso({ etiqueta, valor, min, max, unidad, onCambiar }) {
  return (
    <div className="rm__paso">
      <span className="rm__paso-et">{etiqueta}</span>
      <div className="rm__paso-ctl">
        <button type="button" className="rm__paso-btn" aria-label={`Menos ${etiqueta.toLowerCase()}`} disabled={valor <= min} onClick={() => onCambiar(valor - 1)}>−</button>
        <output className="rm__paso-val" aria-live="polite">{valor} {unidad}</output>
        <button type="button" className="rm__paso-btn" aria-label={`Más ${etiqueta.toLowerCase()}`} disabled={valor >= max} onClick={() => onCambiar(valor + 1)}>+</button>
      </div>
    </div>
  )
}

function Ajustes({ cfg, onCambiar, onCerrar }) {
  return (
    <Sheet titulo="Ajustes del pomodoro" onCerrar={onCerrar} ancho="30rem">
      <div className="rm__pasos">
        <Paso etiqueta="Enfoque" valor={cfg.enfoque} min={1} max={90} unidad="min" onCambiar={(v) => onCambiar({ enfoque: v })} />
        <Paso etiqueta="Descanso" valor={cfg.corto} min={1} max={30} unidad="min" onCambiar={(v) => onCambiar({ corto: v })} />
        <Paso etiqueta="Descanso largo" valor={cfg.largo} min={1} max={60} unidad="min" onCambiar={(v) => onCambiar({ largo: v })} />
        <Paso etiqueta="Enfoques hasta el largo" valor={cfg.ciclos} min={2} max={8} unidad="" onCambiar={(v) => onCambiar({ ciclos: v })} />
      </div>
      <p className="sheet__nota">Los cambios valen desde la próxima fase.</p>
      <div className="sheet__acciones">
        <button type="button" className="sheet__boton sheet__boton--sec" onClick={() => onCambiar(POMO_DEFECTO)}>Valores por defecto</button>
        <button type="button" className="sheet__boton sheet__boton--pri" onClick={onCerrar}>Listo</button>
      </div>
    </Sheet>
  )
}

export default function Pomodoro({ relojes, kanji, nombre }) {
  const p = relojes.pomo
  const [ajustes, setAjustes] = useState(false)
  const corriendo = p.estado === 'corriendo'
  const ahora = useAhoraMs(corriendo)
  const restante = corriendo ? Math.max(0, p.finEn - ahora) : p.restante
  const total = duracionFase(p.fase, p.cfg)
  const { grande } = cifras(alSegundo(restante))
  const fase = FASES[p.fase]
  const enfoque = p.fase === 'enfoque'
  const esperando = p.estado === 'quieto' && p.restante === total

  return (
    <div className="rm__cuerpo">
      <Cabecera
        kanji={kanji}
        nombre={nombre}
        derecha={
          <span className="rm__fase">
            <span className="rm__fase-jp" aria-hidden="true">{fase.kanji}</span> {fase.nombre}
          </span>
        }
      />

      <div className="rm__medio rm__medio--centro">
        <Cifras grande={grande} on={enfoque ? undefined : 'var(--ok)'} etiqueta={`${fase.nombre}: ${grande}`} />
        <Celdas fraccion={total ? restante / total : 0} className="rm__progreso" />
        <ol className="rm__ciclos" aria-label={`${p.hechos} de ${p.cfg.ciclos} enfoques hechos`}>
          {Array.from({ length: p.cfg.ciclos }, (_, i) => <li key={i} className={i < p.hechos ? 'is-on' : ''} />)}
        </ol>
      </div>

      <div className="rm__controles">
        <Boton className="rm__btn--icono" onClick={() => setAjustes(true)} aria-label="Ajustes del pomodoro"><Icono nombre="ajustes" /></Boton>
        <Boton onClick={p.reiniciar} disabled={esperando && p.hechos === 0 && enfoque}>Reiniciar</Boton>
        <Boton onClick={p.saltar}>Saltar</Boton>
        <Boton variante="pri" onClick={corriendo ? p.pausar : p.iniciar}>
          {corriendo ? 'Pausar' : p.estado === 'pausa' ? 'Seguir' : enfoque ? 'Enfocar' : 'Descansar'}
        </Boton>
      </div>

      {ajustes && <Ajustes cfg={p.cfg} onCambiar={p.configurar} onCerrar={() => setAjustes(false)} />}
    </div>
  )
}
