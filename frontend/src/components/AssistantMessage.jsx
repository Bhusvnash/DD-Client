/**
 * Respuesta del asistente con Markdown sanitizado, botón Copiar íntegro y tiempo de respuesta discreto.
 */
import { memo, useEffect, useRef, useState } from 'react'
import { useMarkdown } from '../hooks/useMarkdown'
import { formatearDuracion } from '../utils/format'

export default memo(function AssistantMessage({
  content,
  error,
  duracionSegundos,
  transmitiendo,
}) {
  const html = useMarkdown(content)
  const [copiado, setCopiado] = useState(false)
  const timerCopiaRef = useRef(null)

  useEffect(() => {
    return () => {
      if (timerCopiaRef.current !== null) clearTimeout(timerCopiaRef.current)
    }
  }, [])

  function copiarRespuesta() {
    if (!navigator.clipboard?.writeText) return
    navigator.clipboard
      .writeText(content)
      .then(() => {
        setCopiado(true)
        if (timerCopiaRef.current !== null) clearTimeout(timerCopiaRef.current)
        timerCopiaRef.current = setTimeout(() => {
          setCopiado(false)
        }, 1500)
      })
      .catch(() => {})
  }

  const duracionTexto = formatearDuracion(duracionSegundos)

  return (
    <article
      className={`msg msg-asistente${transmitiendo ? ' transmitiendo' : ''}`}
    >
      <div className="msg-cabecera">
        <div className="rol rol-asistente">
          <span>Asistente</span>
          {transmitiendo && (
            <span className="badge-stream">Generando...</span>
          )}
        </div>
        {content && (
          <div className="msg-acciones">
            <button
              type="button"
              className="btn-msg-accion"
              onClick={copiarRespuesta}
              aria-label="Copiar respuesta del asistente"
            >
              <i
                className={`ph-duotone ${copiado ? 'ph-check' : 'ph-clipboard'}`}
                aria-hidden="true"
              />
              <span>{copiado ? '¡Copiado!' : 'Copiar'}</span>
            </button>
          </div>
        )}
      </div>

      <div
        className="cuerpo-asistente"
        dangerouslySetInnerHTML={{ __html: html }}
      />

      {error && <p className="error-respuesta">{error}</p>}

      {duracionTexto && (
        <div className="pie-asistente">
          <span className="tiempo-respuesta" title="Duración de respuesta">
            {duracionTexto}
          </span>
        </div>
      )}
    </article>
  )
})
