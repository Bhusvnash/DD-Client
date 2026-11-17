/**
 * Componente de entrada de texto (composer) para redactar y enviar mensajes al chat o detener la generación.
 */
// src/components/Composer.jsx
import { useState, useRef } from 'react'
import { useChat } from '../contexts/ChatContext'
import { enviarChat } from '../services/api'

export default function Composer({ ajustes }) {
  const [texto, setTexto] = useState('')
  const textareaRef = useRef(null)
  const { state, dispatch, controladorRef } = useChat()

  const puedeEnviar = state.ollamaActivo && state.hayModelos && !state.generando

  async function enviar() {
    if (!puedeEnviar || texto.trim() === '') return

    const textoLimpio = texto
    setTexto('')

    dispatch({ type: 'ADD_USER_MSG', texto: textoLimpio })
    dispatch({ type: 'ADD_ASSISTANT_MSG' })
    dispatch({ type: 'SET_GENERANDO', valor: true })

    const controller = new AbortController()
    controladorRef.current = controller

    // Armar petición (equivalente a armarPeticion() de chat.js)
    const mensajesParaApi = [
      ...state.mensajes,
      { role: 'user', content: textoLimpio },
    ]
      .filter((m) => typeof m.content === 'string' && m.content.trim() !== '')
      .map((m) => ({ role: m.role, content: m.content }))

    const peticion = {
      model: state.modeloActual,
      messages: mensajesParaApi,
    }
    if (ajustes?.system?.trim()) peticion.system = ajustes.system
    const options = {}
    if (ajustes?.temperature !== null && ajustes?.temperature !== undefined) options.temperature = ajustes.temperature
    if (ajustes?.num_ctx !== null && ajustes?.num_ctx !== undefined) options.num_ctx = ajustes.num_ctx
    if (Object.keys(options).length) peticion.options = options

    try {
      const resp = await enviarChat(peticion, controller.signal)
      if (!resp.ok || !resp.body) {
        let datos = {}
        try {
          datos = await resp.json()
        } catch {
          datos = {}
        }
        dispatch({
          type: 'SET_ASSISTANT_ERROR',
          error:
            typeof datos.error === 'string'
              ? datos.error
              : 'No se pudo obtener la respuesta.',
        })
        return
      }

      // Leer streaming NDJSON
      const reader = resp.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lineas = buffer.split(/\r?\n/)
        buffer = lineas.pop() ?? ''

        for (const linea of lineas) {
          const txt = linea.trim()
          if (!txt) continue
          let obj
          try {
            obj = JSON.parse(txt)
          } catch {
            continue
          }
          if (typeof obj.error === 'string' && obj.error) {
            dispatch({ type: 'SET_ASSISTANT_ERROR', error: obj.error })
            continue
          }
          const chunk = obj.message?.content ?? ''
          if (chunk) {
            dispatch({ type: 'UPDATE_LAST_ASSISTANT', chunk })
          }
        }
      }
    } catch (error) {
      if (error?.name === 'AbortError') return
      dispatch({
        type: 'SET_ASSISTANT_ERROR',
        error: 'Se cortó la conexión con Ollama.',
      })
    } finally {
      dispatch({ type: 'SET_GENERANDO', valor: false })
      controladorRef.current = null
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault()
      enviar()
    }
  }

  function detener() {
    controladorRef.current?.abort()
  }

  return (
    <form
      className="composer"
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault()
        enviar()
      }}
    >
      <textarea
        ref={textareaRef}
        rows={1}
        placeholder="Escribe un mensaje..."
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value)
          e.target.style.height = 'auto'
          e.target.style.height = Math.min(e.target.scrollHeight, 160) + 'px'
        }}
        onKeyDown={handleKeyDown}
      />
      {state.generando ? (
        <button
          type="button"
          className="btn-circular btn-detener"
          aria-label="Detener"
          onClick={detener}
        >
          <i className="bi bi-stop-fill" aria-hidden="true" />
        </button>
      ) : (
        <button
          type="submit"
          className="btn-circular btn-enviar"
          aria-label="Enviar"
          disabled={!puedeEnviar || texto.trim() === ''}
        >
          <i className="bi bi-send" aria-hidden="true" />
        </button>
      )}
    </form>
  )
}
