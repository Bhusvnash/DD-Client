/**
 * Compositor de mensajes con auto-ajuste de altura al escribir o pegar multilínea.
 */
import { useEffect, useRef, useState } from 'react'
import { useChat } from '../contexts/ChatContext'

export default function Composer() {
  const [texto, setTexto] = useState('')
  const textareaRef = useRef(null)
  const { state, enviarMensaje, detenerGeneracion } = useChat()

  const puedeEnviar =
    state.estadoOllama === 'activo' && state.hayModelos && !state.generando

  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    if (texto) {
      el.style.height = `${Math.min(el.scrollHeight, 180)}px`
    }
  }, [texto])

  async function enviar() {
    if (!puedeEnviar || texto.trim() === '') return
    const aEnviar = texto
    setTexto('')
    await enviarMensaje(aEnviar)
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault()
      enviar()
    }
  }

  return (
    <form
      className={`composer${state.generando ? ' composer-streaming' : ''}`}
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault()
        enviar()
      }}
    >
      <textarea
        ref={textareaRef}
        rows={1}
        placeholder="Escribe un mensaje... (pega código o texto multilínea)"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={handleKeyDown}
      />
      {state.generando ? (
        <button
          type="button"
          className="btn-circular btn-detener"
          aria-label="Detener generación"
          onClick={detenerGeneracion}
        >
          <i className="ph-duotone ph-stop" aria-hidden="true" />
        </button>
      ) : (
        <button
          type="submit"
          className="btn-circular btn-enviar"
          aria-label="Enviar mensaje"
          disabled={!puedeEnviar || texto.trim() === ''}
        >
          <i className="ph-duotone ph-paper-plane-tilt" aria-hidden="true" />
        </button>
      )}
    </form>
  )
}
