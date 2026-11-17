/**
 * Componente que renderiza el botón de exportar y el diálogo modal con la ruta del archivo generado.
 */
// src/components/ExportModal.jsx
import { useState } from 'react'
import { useChat } from '../contexts/ChatContext'
import { exportarCharla as exportarAPI } from '../services/api'

export default function ExportButton() {
  const { state, dispatch } = useChat()
  const [modalAbierto, setModalAbierto] = useState(false)
  const [ruta, setRuta] = useState('')
  const [error, setError] = useState('')

  const hayTexto = state.mensajes.some(
    (m) =>
      (m.role === 'user' || m.role === 'assistant') &&
      typeof m.content === 'string' &&
      m.content.trim() !== ''
  )

  async function exportar() {
    setError('')
    try {
      const datos = await exportarAPI(state.mensajes)
      setRuta(datos.ruta ?? '')
      dispatch({ type: 'MARCAR_EXPORTADA' })
      setModalAbierto(true)
    } catch (err) {
      setError(err.message)
    }
  }

  async function copiarRuta() {
    try {
      await navigator.clipboard.writeText(ruta)
    } catch {
      // fallback
    }
  }

  return (
    <>
      <button
        type="button"
        className="btn-exportar"
        disabled={!hayTexto}
        onClick={exportar}
      >
        <i className="bi bi-download" aria-hidden="true" /> Exportar
      </button>

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      {modalAbierto && (
        <div className="modal show d-block" tabIndex={-1}>
          <div className="modal-dialog">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">Charla exportada</h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setModalAbierto(false)}
                />
              </div>
              <div className="modal-body">
                <p className="mb-2">Se guardó en:</p>
                <input
                  type="text"
                  className="form-control"
                  value={ruta}
                  readOnly
                />
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={copiarRuta}
                >
                  Copiar ruta
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setModalAbierto(false)}
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
