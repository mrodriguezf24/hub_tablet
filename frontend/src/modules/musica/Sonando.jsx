import Panel from '../../components/Panel/Panel.jsx'
import { Celdas, Portada } from './Musica/piezas.jsx'
import './Musica/Musica.css'

export const hayMusica = (d) => Boolean(d?.conectado && d?.hay_pista)

/** Lo que suena, en pequeño, para el modo ambiente (`d` y `progreso` salen de useMusica). */
export default function Sonando({ d, progreso }) {
  if (!hayMusica(d)) return null
  return (
    <Panel className={'mu-amb' + (d.sonando ? '' : ' is-pausa')} aria-label={`${d.sonando ? 'Suena' : 'En pausa'}: ${d.titulo}, de ${d.artistas}`}>
      <Portada url={d.portada} alt="" />
      <div className="mu-amb__texto">
        <span className="mu-amb__cab">{d.sonando ? 'SONANDO' : 'EN PAUSA'}</span>
        <span className="mu-amb__titulo">{d.titulo}</span>
        <span className="mu-amb__artistas">{d.artistas}</span>
        <Celdas fraccion={d.duracion_ms ? progreso / d.duracion_ms : 0} celdas={24} />
      </div>
    </Panel>
  )
}
