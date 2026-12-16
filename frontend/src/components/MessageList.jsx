/**
 * Contenedor de mensajes del chat con auto-scroll, estado vacío, memoización y copia de código.
 */
import { useEffect, useRef } from 'react'
import { useChat } from '../contexts/ChatContext'
import UserMessage from './UserMessage'
import AssistantMessage from './AssistantMessage'
import DecryptedText from './DecryptedText'

export default function MessageList() {
  const { state, editarYReenviar } = useChat()
  const contenedorRef = useRef(null)

  // Auto-scroll al final cuando llegan mensajes nuevos si el usuario está cerca del final
  useEffect(() => {
    const el = contenedorRef.current
    if (!el) return
    const cercaDelFinal = el.scrollHeight - el.scrollTop - el.clientHeight < 140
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

  const vacio = state.mensajes.length === 0

  return (
    <section
      ref={contenedorRef}
      className={`mensajes${vacio ? ' mensajes-vacio' : ''}`}
      aria-live="polite"
      aria-busy={state.generando}
      onClick={handleCopy}
    >
      {vacio ? (
        <div className="estado-vacio">
          <div className="bento-bienvenida">
            <DecryptedText
              text="TERMINAL LOCAL // OLLAMA"
              animateOn="mount"
              className="seccion-kicker"
            />
            <h1 className="bienvenida-titulo">
              {state.modeloActual
                ? `Listo con ${state.modeloActual}`
                : 'Listo para conversar'}
            </h1>
            <p className="bienvenida-texto">
              Escribe abajo para iniciar una consulta local. Puedes cambiar el
              modelo en cualquier turno, ajustar parámetros en Configuración o
              revisar recursos del equipo sin salir del chat.
            </p>
            <div className="bienvenida-pistas">
              <span>
                <kbd>Enter</kbd> enviar
              </span>
              <span>
                <kbd>Shift</kbd> + <kbd>Enter</kbd> salto de línea
              </span>
              <span>100% offline</span>
            </div>
          </div>
        </div>
      ) : (
        state.mensajes.map((msg, i) =>
          msg.role === 'user' ? (
            <UserMessage
              key={msg.id ?? i}
              index={i}
              content={msg.content}
              generando={state.generando}
              onEditar={editarYReenviar}
            />
          ) : (
            <AssistantMessage
              key={msg.id ?? i}
              content={msg.content}
              error={msg.error}
              duracionSegundos={msg.duracionSegundos}
              transmitiendo={
                state.generando && i === state.mensajes.length - 1
              }
            />
          )
        )
      )}
    </section>
  )
}
