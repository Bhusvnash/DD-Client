/**
 * Botón superior de exportación de charla.
 */
import { useChat } from '../contexts/ChatContext'
import { hayTextoEnMensajes } from '../services/api'

export default function ExportButton() {
  const { state, abrirExportar, exportando, exportError } = useChat()

  const hayTexto = hayTextoEnMensajes(state.mensajes)

  return (
    <div className="exportar-wrap">
      <button
        type="button"
        className="btn-exportar"
        id="btn-exportar"
        disabled={!hayTexto || exportando}
        onClick={abrirExportar}
      >
        <i className="ph-duotone ph-download-simple" aria-hidden="true" />{' '}
        <span>{exportando ? 'Exportando...' : 'Exportar'}</span>
      </button>

      {exportError && (
        <div className="alerta-exportar" role="alert">
          {exportError}
        </div>
      )}
    </div>
  )
}
