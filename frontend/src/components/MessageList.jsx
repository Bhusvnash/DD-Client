/**
 * Componente contenedor de la lista de mensajes del chat con auto-scroll y delegado para copiar código.
 */
// src/components/MessageList.jsx
import { useRef, useEffect } from 'react'
import { useChat } from '../contexts/ChatContext'
import UserMessage from './UserMessage'
import AssistantMessage from './AssistantMessage'

export default function MessageList() {
  const { state } = useChat()
  const contenedorRef = useRef(null)

  // Auto-scroll al final cuando llegan mensajes nuevos
  useEffect(() => {
    const el = contenedorRef.current
    if (!el) return
    const cercaDelFinal = el.scrollHeight - el.scrollTop - el.clientHeight < 120
    if (cercaDelFinal) el.scrollTop = el.scrollHeight
  }, [state.mensajes])

  function handleCopy(e) {
    const btn = e.target.closest('.btn-copiar')
    if (!btn || !navigator.clipboard?.writeText) return
    const code =
      btn.closest('.bloque-codigo')?.querySelector('code')?.textContent ?? ''
    const label = btn.querySelector('.btn-copiar-texto')
    navigator.clipboard
      .writeText(code)
      .then(() => {
        if (label) {
          label.textContent = '¡Copiado!'
          setTimeout(() => {
            label.textContent = 'Copiar'
          }, 1500)
        }
      })
      .catch(() => {})
  }

  return (
    <section
      ref={contenedorRef}
      className="mensajes"
      aria-live="polite"
      aria-busy={state.generando}
      onClick={handleCopy}
    >
      {state.mensajes.map((msg, i) =>
        msg.role === 'user' ? (
          <UserMessage key={i} content={msg.content} />
        ) : (
          <AssistantMessage key={i} content={msg.content} error={msg.error} />
        )
      )}
    </section>
  )
}
