import { useAhoraMs } from '../../../../core/useAhoraMs.js'
import Rueda from '../../../../components/Rueda/Rueda.jsx'
import { Boton, Cabecera, Celdas, Cifras } from '../piezas.jsx'
import { alSegundo, cifras, duracionTexto } from '../formato.js'

const PRESETS = [{ label: '1 min', ms: 60000 }, { label: '5 min', ms: 300000 }, { label: '10 min', ms: 600000 }, { label: '15 min', ms: 900000 }]

function Ajuste({ t }) {
  const h = Math.floor(t.duracion / 3600000)
  const m = Math.floor(t.duracion / 60000) % 60
  const s = Math.floor(t.duracion / 1000) % 60
  const poner = (nh, nm, ns) => t.fijar(((nh * 60 + nm) * 60 + ns) * 1000)
  return (
    <div className="rm__medio rm__medio--ajuste">
      <div className="rm__ruedas" role="group" aria-label="Duración">
        <Rueda valor={h} min={0} max={23} etiqueta="Horas" unidad="h" onCambiar={(v) => poner(v, m, s)} />
        <Rueda valor={m} min={0} max={59} etiqueta="Minutos" unidad="min" onCambiar={(v) => poner(h, v, s)} />
        <Rueda valor={s} min={0} max={59} etiqueta="Segundos" unidad="s" onCambiar={(v) => poner(h, m, v)} />
      </div>
      <div className="rm__atajos" role="group" aria-label="Duraciones habituales">
        {PRESETS.map((p) => (
          <button key={p.ms} type="button" className="rm__atajo" aria-pressed={t.duracion === p.ms} onClick={() => t.fijar(p.ms)}>
            {p.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export default function Temporizador({ relojes, kanji, nombre }) {
  const t = relojes.temp
  const corriendo = t.estado === 'corriendo'
  const ahora = useAhoraMs(corriendo)
  const restante = corriendo ? Math.max(0, t.finEn - ahora) : t.restante
  const quieto = t.estado === 'quieto'

  const mostrar = alSegundo(restante)
  const { grande, pequeno } = cifras(mostrar)
  const derecha = { quieto: 'Elige la duración', corriendo: `De ${duracionTexto(t.duracion)}`, pausa: 'En pausa', fin: 'Terminado' }[t.estado]

  return (
    <div className="rm__cuerpo">
      <Cabecera kanji={kanji} nombre={nombre} derecha={derecha} />

      {quieto ? (
        <Ajuste t={t} />
      ) : (
        <div className="rm__medio rm__medio--centro">
          <Cifras grande={grande} pequeno={pequeno} on={t.estado === 'fin' ? 'var(--accent)' : undefined} etiqueta={grande + pequeno} />
          <Celdas fraccion={t.duracion ? restante / t.duracion : 0} className="rm__progreso" />
        </div>
      )}

      <div className="rm__controles">
        {!quieto && <Boton onClick={t.cancelar}>{t.estado === 'fin' ? 'Cerrar' : 'Cancelar'}</Boton>}
        {t.estado === 'fin' ? (
          <Boton variante="pri" onClick={t.iniciar}>Otra vez</Boton>
        ) : (
          <Boton variante="pri" onClick={corriendo ? t.pausar : t.iniciar} disabled={quieto && t.duracion === 0}>
            {corriendo ? 'Pausar' : t.estado === 'pausa' ? 'Seguir' : 'Iniciar'}
          </Boton>
        )}
      </div>
    </div>
  )
}
