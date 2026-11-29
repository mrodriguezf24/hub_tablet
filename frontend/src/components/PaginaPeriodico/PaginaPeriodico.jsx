import './PaginaPeriodico.css'

/*
 * Marco de página del layout "periodico": cada vista del hub es una página con su cabecera de sección y su pie.
 * `clase` elige el tratamiento tipográfico del título (ver PaginaPeriodico.css); los colores salen del tema.
 */
export const SECCIONES = {
  hoy: { nombre: 'Portada' },
  semana: { nombre: 'Programación', clase: 'banda', lema: 'Los próximos siete días' },
  correo: { nombre: 'Cartas', clase: 'cursiva', lema: 'Aquí se lee, no se contesta. El hub no envía, borra ni marca nada.' },
  radar: { nombre: 'Clasificados', clase: 'cartel', lema: 'Ofertas, búsquedas y postulaciones' },
  habilidades: { nombre: 'Ciencia y saber', clase: 'ciencia', lema: 'Nivel por habilidad y horas de práctica' },
  musica: { nombre: 'Cultura', clase: 'gigante', lema: 'Lo que suena y lo que viene' },
  rutinas: { nombre: 'Pasatiempos', clase: 'casillas', lema: 'Tus rutinas hechas pasatiempo.' },
  habitos: { nombre: 'Vida diaria', clase: 'banda', lema: 'Tu horario, hora por hora' },
  finanzas: { nombre: 'Economía', clase: 'negrita', lema: 'Balance del mes, en pesos' },
}

const Flecha = ({ dir }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={dir < 0 ? 'M19 12H5M11 6l-6 6 6 6' : 'M5 12h14M13 6l6 6-6 6'} />
  </svg>
)

/** Pie de página: la página anterior, dónde estás y la siguiente. Ambas dan la vuelta (ciclo). */
export function PiePagina({ vistas, vista, onIr }) {
  const i = Math.max(0, vistas.findIndex((v) => v.id === vista))
  const n = vistas.length
  const ant = vistas[(i - 1 + n) % n]
  const sig = vistas[(i + 1) % n]
  const nom = (v) => SECCIONES[v.id]?.nombre ?? v.label
  const num = (v) => vistas.findIndex((x) => x.id === v.id) + 1

  return (
    <footer className="pp__pie">
      <button type="button" className="pp__enlace" onClick={() => onIr(ant.id, -1)}>
        <Flecha dir={-1} />Página {num(ant)}: {nom(ant)}
      </button>
      <span className="pp__donde">El Diario: {nom(vistas[i])}. <b>Página {i + 1}</b></span>
      <button type="button" className="pp__enlace" onClick={() => onIr(sig.id, 1)}>
        Página {num(sig)}: {nom(sig)}<Flecha dir={1} />
      </button>
    </footer>
  )
}

/** Cabecera de sección + contenido + pie. Con `activo` falso no pone nada alrededor. */
export default function PaginaPeriodico({ activo, vistas, vista, onIr, children }) {
  if (!activo) return children
  const s = SECCIONES[vista]
  return (
    <div className={`pp pp--${s.clase}`}>
      <header className="pp__cab">
        <h1 className="pp__titulo" aria-label={s.nombre}>
          {s.clase === 'casillas'
            ? [...s.nombre.toUpperCase()].map((c, k) => <span key={k} className="pp__casilla" aria-hidden="true">{c}</span>)
            : s.nombre}
        </h1>
        <p className="pp__lema">{s.lema}</p>
      </header>
      <div className="pp__cuerpo">{children}</div>
      <PiePagina vistas={vistas} vista={vista} onIr={onIr} />
    </div>
  )
}
