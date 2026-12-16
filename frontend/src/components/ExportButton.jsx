/**
 * Componente que renderiza el botón de exportar (RF-09).
 */
// src/components/ExportButton.jsx
import { useChat } from '../contexts/ChatContext'
import { hayTextoEnMensajes } from '../services/api'

export default function ExportButton() {
  const { state, exportar, exportando, exportError } = useChat()

  const hayTexto = hayTextoEnMensajes(state.mensajes)

  return (
    <div className="exportar-wrap">
      <button
        type="button"
        className="btn-exportar"
        id="btn-exportar"
        disabled={!hayTexto || exportando}
        onClick={exportar}
      >
        <i className="bi bi-download" aria-hidden="true" />{' '}
        {exportando ? 'Exportando...' : 'Exportar'}
      </button>

      {exportError && (
        <div className="alerta-exportar" role="alert">
          {exportError}
        </div>
      )}
    </div>
  )
}
