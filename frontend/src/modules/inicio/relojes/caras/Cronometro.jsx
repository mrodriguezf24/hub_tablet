import { useAhoraMs } from '../../../../core/useAhoraMs.js'
import { useMovimientoReducido } from '../../../../core/useMovimientoReducido.js'
import { Boton, Cabecera, Cifras } from '../piezas.jsx'
import { cifras } from '../formato.js'

const texto = (ms) => {
  const c = cifras(ms, { cs: true })
  return c.grande + c.pequeno
}

export default function Cronometro({ relojes, kanji, nombre }) {
  const c = relojes.crono
  const reducido = useMovimientoReducido()
  const corriendo = c.inicio !== null
  // A pantalla completa de fotogramas solo mientras corre; con movimiento reducido, sin centésimas
  const ahora = useAhoraMs(corriendo)
  const ms = c.acumulado + (corriendo ? ahora - c.inicio : 0)
  const { grande, pequeno } = cifras(ms, { cs: !reducido })

  const v = c.vueltas
  const parciales = v.map((x) => x.parcial)
  const mejor = v.length >= 3 ? Math.min(...parciales) : null
  const peor = v.length >= 3 ? Math.max(...parciales) : null

  return (
    <div className="rm__cuerpo">
      <Cabecera kanji={kanji} nombre={nombre} derecha={v.length ? `${v.length} ${v.length === 1 ? 'vuelta' : 'vueltas'}` : corriendo ? 'En marcha' : ms > 0 ? 'En pausa' : 'Listo'} />

      <div className="rm__medio">
        <Cifras grande={grande} pequeno={pequeno} etiqueta={texto(ms)} />
        <ol className="rm__vueltas" aria-label="Vueltas">
          {v.length === 0 && <li className="rm__vacio">Las vueltas aparecen aquí</li>}
          {v.map((x, i) => (
            <li key={v.length - i} className={'rm__vuelta' + (x.parcial === mejor ? ' is-mejor' : x.parcial === peor ? ' is-peor' : '')}>
              <span className="rm__vuelta-n">{String(v.length - i).padStart(2, '0')}</span>
              <span className="rm__vuelta-t">{texto(x.parcial)}</span>
              <span className="rm__vuelta-total">{texto(x.total)}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="rm__controles">
        {corriendo
          ? <Boton onClick={c.vuelta}>Vuelta</Boton>
          : <Boton onClick={c.reiniciar} disabled={ms === 0}>Reiniciar</Boton>}
        <Boton variante="pri" onClick={c.alternar}>{corriendo ? 'Pausar' : ms > 0 ? 'Seguir' : 'Iniciar'}</Boton>
      </div>
    </div>
  )
}
