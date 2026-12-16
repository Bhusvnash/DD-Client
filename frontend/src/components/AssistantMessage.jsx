/**
 * Componente que renderiza la respuesta del asistente virtual con soporte para Markdown y gestión de errores.
 */
// src/components/AssistantMessage.jsx
import { memo } from 'react'
import { useMarkdown } from '../hooks/useMarkdown'

export default memo(function AssistantMessage({ content, error }) {
  const html = useMarkdown(content)

  return (
    <article className="msg msg-asistente">
      <div className="rol rol-asistente">Asistente</div>
      <div
        className="cuerpo-asistente"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {error && <p className="error-respuesta">{error}</p>}
    </article>
  )
})
