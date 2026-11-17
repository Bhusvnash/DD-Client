/**
 * Componente que renderiza el botón de exportar (RF-09).
 */
// src/components/ExportModal.jsx
import { useChat } from '../contexts/ChatContext'
export { default as ExportDialog } from './ExportDialog'

export default function ExportButton() {
  const { state, exportar, exportError } = useChat()

  const hayTexto = state.mensajes.some(
    (m) =>
      (m.role === 'user' || m.role === 'assistant') &&
      typeof m.content === 'string' &&
      m.content.trim() !== ''
  )

  return (
    <>
      <button
        type="button"
        className="btn-exportar"
        id="btn-exportar"
        disabled={!hayTexto}
        onClick={exportar}
      >
        <i className="bi bi-download" aria-hidden="true" /> Exportar
      </button>

      {exportError && (
        <div className="alert alert-danger mt-2" role="alert">
          {exportError}
        </div>
      )}
    </>
  )
}
