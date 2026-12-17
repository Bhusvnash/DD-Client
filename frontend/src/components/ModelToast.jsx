/**
 * Notificación flotante (toast) con la ficha técnica resumida al seleccionar o cargar un modelo.
 */
import { useChat } from '../contexts/ChatContext'

export default function ModelToast() {
  const { toastModelo, cerrarToastModelo } = useChat()

  if (!toastModelo) return null

  const esError = toastModelo.tipo === 'error'
  const detalle = toastModelo.detalle ?? {}

  const chips = [
    detalle.familia ? `Familia: ${detalle.familia}` : null,
    detalle.tamanoParametros ? `Params: ${detalle.tamanoParametros}` : null,
    detalle.cuantizacion ? `Quant: ${detalle.cuantizacion}` : null,
    typeof detalle.contextLength === 'number'
      ? `Ctx: ${detalle.contextLength.toLocaleString('es')}`
      : null,
  ].filter(Boolean)

  return (
    <aside
      className={`toast-modelo${esError ? ' toast-error' : ''}`}
      role="status"
      aria-live="polite"
    >
      <div className="toast-cabecera">
        <div className="toast-titulo-wrap">
          <span className="toast-kicker">
            {esError ? 'ERROR DE DETALLE' : 'MODELO ACTIVO'}
          </span>
          <strong className="toast-nombre">
            {esError ? toastModelo.nombre : detalle.nombre}
          </strong>
        </div>
        <button
          type="button"
          className="toast-cerrar"
          aria-label="Cerrar aviso del modelo"
          onClick={cerrarToastModelo}
        >
          <i className="ph-duotone ph-x" aria-hidden="true" />
        </button>
      </div>

      {esError ? (
        <p className="toast-mensaje-error">{toastModelo.error}</p>
      ) : chips.length > 0 ? (
        <div className="toast-chips">
          {chips.map((c) => (
            <span key={c} className="toast-chip">
              {c}
            </span>
          ))}
        </div>
      ) : (
        <p className="toast-sin-datos">
          Sin metadatos técnicos adicionales reportados por Ollama.
        </p>
      )}
    </aside>
  )
}
