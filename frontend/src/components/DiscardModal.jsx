/**
 * Diálogo modal de aviso de charla sin exportar (RF-11).
 */
// src/components/DiscardModal.jsx
export default function DiscardModal({
  abierto,
  onCancelar,
  onExportar,
  onConfirmar,
}) {
  if (!abierto) return null

  return (
    <div
      className="modal show d-block"
      id="modal-sin-exportar"
      tabIndex={-1}
      role="dialog"
      aria-labelledby="titulo-sin-exportar"
      aria-modal="true"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.6)' }}
    >
      <div className="modal-dialog">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title" id="titulo-sin-exportar">
              Charla sin exportar
            </h5>
          </div>
          <div className="modal-body">
            <p className="mb-0">
              Esta charla tiene mensajes que no están en un archivo. Si continúas, se pierden.
            </p>
          </div>
          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              id="btn-cancelar-descarte"
              onClick={onCancelar}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-success"
              id="btn-exportar-descarte"
              onClick={onExportar}
            >
              Exportar
            </button>
            <button
              type="button"
              className="btn btn-danger"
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
