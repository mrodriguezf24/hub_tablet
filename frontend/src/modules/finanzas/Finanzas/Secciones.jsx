import SegmentDisplay from '../../../components/SegmentDisplay/SegmentDisplay.jsx'
import { MES_CORTO } from '../../../core/fechas.js'
import { dinero, estadoFijo, nombreMesCorto, partes, progresoMeta, progresoPresupuesto, variacion } from '../calculos.js'

const CELDAS = 24

/** Barra de celdas (la misma de la Agenda y las Rutinas). El color lo pone el nivel (`nv-0` … `nv-3`) del contenedor. */
export function Celdas({ fraccion }) {
  const llenas = Math.round(Math.min(1, Math.max(0, fraccion)) * CELDAS)
  return (
    <span className="fz__celdas" aria-hidden="true">
      {Array.from({ length: CELDAS }, (_, i) => <i key={i} className={i < llenas ? 'is-on' : ''} style={{ '--i': i }} />)}
    </span>
  )
}

function IconoMas() {
  return (
    <svg viewBox="0 0 24 24" width="1.125rem" height="1.125rem" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}
function IconoPuntos() {
  return (
    <svg viewBox="0 0 24 24" width="1.375rem" height="1.375rem" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" aria-hidden="true">
      <path d="M5 12h.01M12 12h.01M19 12h.01" />
    </svg>
  )
}

function Cabecera({ titulo, jp, accion }) {
  return (
    <header className="fz__cab">
      <h2 className="fz__tit">{titulo}{jp && <span className="fz__tit-jp" aria-hidden="true"> {jp}</span>}</h2>
      {accion && <button type="button" className="fz__anadir" onClick={accion.onClick}><IconoMas /> {accion.etiqueta}</button>}
    </header>
  )
}

// ------------------------------------------------------------------ resumen

export function Resumen({ datos }) {
  const { totales, anterior } = datos
  // Gasto medio por día: en el mes en curso, hasta hoy; en un mes pasado, entre todos sus días
  const [a, m] = datos.mes.split('-').map(Number)
  const dias = datos.mes === datos.hoy.slice(0, 7) ? Number(datos.hoy.slice(8)) : new Date(a, m, 0).getDate()
  const porDia = Math.round(totales.gasto / Math.max(1, dias))
  const v = variacion(totales.gasto, anterior.gasto)
  const { pesos, cent } = partes(totales.gasto)
  return (
    <section className="fz__panel fz__resumen" aria-label="Resumen del mes">
      <Cabecera titulo="Resumen" jp="概要" />
      <div className="fz__gastado">
        <span className="fz__etq">GASTADO</span>
        <div className="fz__cifras" role="img" aria-label={`Gastado: ${dinero(totales.gasto)}`}>
          <span className="fz__signo" aria-hidden="true">$</span>
          <SegmentDisplay value={pesos} size="3.75rem" gap={0.07} />
          <SegmentDisplay value={'.' + cent} size="1.875rem" gap={0.09} />
        </div>
      </div>
      <dl className="fz__totales">
        <div><dt>Ingresos</dt><dd>{dinero(totales.ingreso)}</dd></div>
        <div><dt>Gasto por día</dt><dd>{dinero(porDia)}</dd></div>
        <div><dt>Balance</dt><dd className={totales.balance < 0 ? 'fz__neg' : 'fz__pos'}>{totales.balance > 0 ? '+' : ''}{dinero(totales.balance)}</dd></div>
      </dl>
      <p className="fz__comparacion">
        {v === null ? 'Sin datos del mes anterior para comparar.' : v === 0 ? `Igual que en ${nombreMesCorto(anterior.mes)}.` : (
          <>
            <i className={'fz__flecha ' + (v > 0 ? 'is-arriba' : 'is-abajo')} aria-hidden="true" />
            {Math.abs(v)} % {v > 0 ? 'más' : 'menos'} gasto que en {nombreMesCorto(anterior.mes)}
          </>
        )}
      </p>
    </section>
  )
}

// ------------------------------------------------------------------ presupuestos

export function Presupuestos({ datos, onEditar, onNuevo }) {
  const filas = datos.categorias
    .map((c) => {
      const gastado = datos.por_categoria[c.id] ?? 0
      const presupuesto = datos.presupuestos[c.id] ?? 0
      return { c, gastado, presupuesto, p: progresoPresupuesto(gastado, presupuesto) }
    })
    .filter((f) => f.gastado > 0 || f.presupuesto > 0)
    .sort((a, b) => (b.p?.fraccion ?? -1) - (a.p?.fraccion ?? -1) || b.gastado - a.gastado)

  return (
    <section className="fz__panel fz__presupuestos" aria-label="Presupuestos por categoría">
      <Cabecera titulo="Presupuestos" jp="予算" accion={{ etiqueta: 'Presupuesto', onClick: onNuevo }} />
      {filas.length === 0 ? (
        <p className="fz__vacio">Aún no hay gastos ni presupuestos este mes. Fija un presupuesto con el botón de arriba y verás cómo se llena la barra.</p>
      ) : (
        <ul className="fz__lista">
          {filas.map(({ c, gastado, presupuesto, p }) => (
            <li key={c.id}>
              <button type="button" className={`fz__fila nv-${p ? p.nivel : 0}${p && p.nivel === 3 ? ' is-critico' : ''}`} onClick={() => onEditar(c.id)}>
                <span className="fz__fila-cab">
                  <span className="fz__fila-nombre">{c.nombre}</span>
                  <span className="fz__fila-monto">{dinero(gastado)}{p && <small> de {dinero(presupuesto)}</small>}</span>
                </span>
                {p ? (
                  <>
                    <span className="fz__fila-barra"><Celdas fraccion={p.fraccion} /><span className="fz__pct">{p.pct} %</span></span>
                    <span className="fz__fila-sub">{p.excedido ? `Te pasaste ${dinero(-p.restante)}` : p.restante === 0 ? 'Presupuesto agotado' : `Quedan ${dinero(p.restante)}`}</span>
                  </>
                ) : <span className="fz__fila-sub">Sin presupuesto · toca para fijarlo</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

// ------------------------------------------------------------------ movimientos

const diaMes = (iso) => `${Number(iso.slice(8, 10))} ${MES_CORTO[Number(iso.slice(5, 7)) - 1]}`

export function Movimientos({ datos, onEditar }) {
  const nombres = Object.fromEntries(datos.categorias.map((c) => [c.id, c.nombre]))
  const lista = datos.movimientos
  return (
    <section className="fz__panel fz__movimientos" aria-label="Movimientos del mes">
      <Cabecera titulo="Movimientos" jp="取引" />
      {lista.length === 0 ? (
        <p className="fz__vacio">Todavía no hay movimientos este mes. Toca «Gasto» para apuntar el primero.</p>
      ) : (
        <ul className="fz__lista fz__lista--mov">
          {lista.map((m) => (
            <li key={m.id}>
              <button type="button" className="fz__mov" onClick={() => onEditar(m)}>
                <span className="fz__mov-dia">{diaMes(m.fecha)}</span>
                <span className="fz__mov-texto">
                  <span className="fz__mov-nota">{m.nota || nombres[m.categoria] || 'Sin categoría'}</span>
                  {m.nota && <span className="fz__fila-sub">{nombres[m.categoria] ?? ''}{m.origen === 'fijo' ? ' · pago fijo' : ''}</span>}
                </span>
                <span className={'fz__mov-monto' + (m.tipo === 'ingreso' ? ' fz__pos' : '')}>{m.tipo === 'ingreso' ? '+' : '−'}{dinero(m.importe)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

// ------------------------------------------------------------------ pagos fijos

export function Fijos({ datos, onPagar, onEditar, onNuevo }) {
  const filas = datos.fijos
    .map((f) => ({ f, e: estadoFijo(f, datos.hoy) }))
    .sort((a, b) => Number(a.e.pagado) - Number(b.e.pagado) || b.e.fraccion - a.e.fraccion)
  return (
    <section className="fz__panel fz__fijos" aria-label="Pagos fijos">
      <Cabecera titulo="Pagos fijos" jp="定期" accion={{ etiqueta: 'Añadir', onClick: onNuevo }} />
      {filas.length === 0 ? (
        <p className="fz__vacio">Añade lo que se cobra cada mes (alquiler, suscripciones, el móvil) y verás cuánto falta para el próximo cargo.</p>
      ) : (
        <ul className="fz__lista">
          {filas.map(({ f, e }) => (
            <li key={f.id} className={`fz__item nv-${e.nivel}${e.vencida ? ' is-critico' : ''}${e.pagado ? ' is-pagado' : ''}`}>
              <div className="fz__fila-cab">
                <span className="fz__fila-nombre">{f.nombre}</span>
                <span className="fz__fila-monto">{dinero(f.importe)}</span>
                <button type="button" className="fz__mas" onClick={() => onEditar(f)} aria-label={`Editar el pago fijo ${f.nombre}`}><IconoPuntos /></button>
              </div>
              <span className="fz__fila-barra"><Celdas fraccion={e.fraccion} /></span>
              <div className="fz__item-pie">
                <span className="fz__fila-sub">{e.texto}</span>
                {!e.pagado && <button type="button" className="fz__btn" onClick={() => onPagar(f)}>Pagar</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

// ------------------------------------------------------------------ metas de ahorro

export function Metas({ datos, onAportar, onEditar, onNueva }) {
  return (
    <section className="fz__panel fz__metas" aria-label="Metas de ahorro">
      <Cabecera titulo="Metas de ahorro" jp="目標" accion={{ etiqueta: 'Añadir', onClick: onNueva }} />
      {datos.metas.length === 0 ? (
        <p className="fz__vacio">Crea una meta (un viaje, un fondo de emergencia) y ve cómo avanza la barra con cada aportación.</p>
      ) : (
        <ul className="fz__lista">
          {datos.metas.map((g) => {
            const p = progresoMeta(g.aportado, g.objetivo)
            return (
              <li key={g.id} className={`fz__item nv-0${p.lograda ? ' is-lograda' : ''}`}>
                <div className="fz__fila-cab">
                  <span className="fz__fila-nombre">{g.nombre}</span>
                  <span className="fz__fila-monto">{dinero(g.aportado)}<small> de {dinero(g.objetivo)}</small></span>
                  <button type="button" className="fz__mas" onClick={() => onEditar(g)} aria-label={`Editar la meta ${g.nombre}`}><IconoPuntos /></button>
                </div>
                <span className="fz__fila-barra"><Celdas fraccion={p.fraccion} /><span className="fz__pct">{p.pct} %</span></span>
                <div className="fz__item-pie">
                  <span className="fz__fila-sub">{p.lograda ? '¡Meta lograda!' : `Faltan ${dinero(p.falta)}`}</span>
                  <button type="button" className="fz__btn" onClick={() => onAportar(g)}>Aportar</button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

