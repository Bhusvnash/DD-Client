/**
 * Diálogo modal que muestra la ruta del archivo exportado y permite copiarla (RF-09).
 */
// src/components/ExportDialog.jsx
import { useEffect, useState } from 'react'

export default function ExportDialog({ abierto, ruta, onClose }) {
  const [copiado, setCopiado] = useState(false)

  useEffect(() => {
    if (!abierto) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [abierto, onClose])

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
      className="modal-fondo"
      id="modal-exportada"
      tabIndex={-1}
      role="dialog"
      aria-labelledby="titulo-exportada"
      aria-modal="true"
    >
      <div className="modal-dialogo">
        <div className="modal-contenido">
          <div className="modal-cabecera">
            <h5 className="modal-titulo" id="titulo-exportada">
              Charla exportada
            </h5>
            <button
              type="button"
              className="modal-cerrar"
              aria-label="Cerrar"
              onClick={onClose}
            >
              ×
            </button>
          </div>
          <div className="modal-cuerpo">
            <p className="modal-etiqueta">Se guardó en:</p>
            <input
              type="text"
              className="campo"
              id="ruta-exportada"
              value={ruta}
              readOnly
            />
          </div>
          <div className="modal-pie">
            <button
              type="button"
              className="btn-modal btn-modal-primario"
              id="copiar-ruta"
              onClick={copiarRuta}
            >
              {copiado ? '¡Copiado!' : 'Copiar ruta'}
            </button>
            <button
              type="button"
              className="btn-modal"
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
