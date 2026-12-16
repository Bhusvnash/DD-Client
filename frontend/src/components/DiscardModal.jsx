/**
 * Diálogo modal de aviso de charla sin exportar (RF-11).
 */
// src/components/DiscardModal.jsx
import { useEffect } from 'react'

export default function DiscardModal({
  abierto,
  exportando,
  onCancelar,
  onExportar,
  onConfirmar,
}) {
  useEffect(() => {
    if (!abierto) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onCancelar()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [abierto, onCancelar])

  if (!abierto) return null

  return (
    <div
      className="modal-fondo"
      id="modal-sin-exportar"
      tabIndex={-1}
      role="dialog"
      aria-labelledby="titulo-sin-exportar"
      aria-modal="true"
    >
      <div className="modal-dialogo">
        <div className="modal-contenido">
          <div className="modal-cabecera">
            <h5 className="modal-titulo" id="titulo-sin-exportar">
              Charla sin exportar
            </h5>
          </div>
          <div className="modal-cuerpo">
            <p className="modal-texto">
              Esta charla tiene mensajes que no están en un archivo. Si continúas, se pierden.
            </p>
          </div>
          <div className="modal-pie">
            <button
              type="button"
              className="btn-modal"
              id="btn-cancelar-descarte"
              onClick={onCancelar}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn-modal btn-modal-exito"
              id="btn-exportar-descarte"
              disabled={exportando}
              onClick={onExportar}
            >
              {exportando ? 'Exportando...' : 'Exportar'}
            </button>
            <button
              type="button"
              className="btn-modal btn-modal-peligro"
              id="btn-confirmar-descarte"
              onClick={onConfirmar}
            >
              Salir / Recargar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
