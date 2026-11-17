/**
 * Diálogo modal que muestra la ruta del archivo exportado y permite copiarla (RF-09).
 */
// src/components/ExportDialog.jsx
import { useState } from 'react'

export default function ExportDialog({ abierto, ruta, onClose }) {
  const [copiado, setCopiado] = useState(false)

  if (!abierto) return null

  async function copiarRuta() {
    try {
      await navigator.clipboard.writeText(ruta)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 1500)
    } catch {
      // fallback
    }
  }

  return (
    <div
      className="modal show d-block"
      id="modal-exportada"
      tabIndex={-1}
      role="dialog"
      aria-labelledby="titulo-exportada"
      aria-modal="true"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.6)' }}
    >
      <div className="modal-dialog">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title" id="titulo-exportada">
              Charla exportada
            </h5>
            <button
              type="button"
              className="btn-close"
              aria-label="Cerrar"
              onClick={onClose}
            />
          </div>
          <div className="modal-body">
            <p className="mb-2">Se guardó en:</p>
            <input
              type="text"
              className="form-control"
              id="ruta-exportada"
              value={ruta}
              readOnly
            />
          </div>
          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-primary"
              id="copiar-ruta"
              onClick={copiarRuta}
            >
              {copiado ? '¡Copiado!' : 'Copiar ruta'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
