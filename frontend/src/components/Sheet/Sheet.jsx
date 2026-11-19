import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import './Sheet.css'

const ENFOCABLES = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Diálogo modal pensado para tablet: se ancla arriba para que el teclado en pantalla no lo tape,
 * se cierra tocando fuera o con Escape, y mantiene el foco dentro mientras está abierto.
 */
export default function Sheet({ titulo, onCerrar, children, ancho = '36rem' }) {
  const panel = useRef(null)
  const idTitulo = useId()

  useEffect(() => {
    const previo = document.activeElement
    const alTeclear = (e) => {
      if (e.key === 'Escape') { onCerrar(); return }
      if (e.key !== 'Tab') return
      const lista = [...panel.current.querySelectorAll(ENFOCABLES)]
      if (lista.length === 0) return
      const primero = lista[0]
      const ultimo = lista[lista.length - 1]
      if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus() }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus() }
    }
    document.addEventListener('keydown', alTeclear)
    return () => { document.removeEventListener('keydown', alTeclear); previo?.focus?.() }
  }, [onCerrar])

  return createPortal(
    <div
      className="sheet"
      // Lo que ocurre aquí no debe llegar a la app (p. ej. al gesto de deslizar entre vistas)
      onPointerDown={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) onCerrar() }}
      onPointerUp={(e) => e.stopPropagation()}
    >
      <div className="sheet__panel" ref={panel} role="dialog" aria-modal="true" aria-labelledby={idTitulo} style={{ '--ancho': ancho }}>
        <h2 id={idTitulo} className="sheet__titulo">{titulo}</h2>
        {children}
      </div>
    </div>,
    document.body,
  )
}
