/**
 * Componente de entrada de texto (composer) para redactar y enviar mensajes al chat o detener la generación.
 */
// src/components/Composer.jsx
import { useState, useRef } from 'react'
import { useChat } from '../contexts/ChatContext'
import { enviarChat, mensajeConTexto } from '../services/api'
import { leerAjustesStorage } from '../services/settings'

const INTERVALO_CHUNKS_MS = 60

export default function Composer() {
  const [texto, setTexto] = useState('')
  const textareaRef = useRef(null)
  const { state, dispatch, controladorRef } = useChat()

  const puedeEnviar =
    state.estadoOllama === 'activo' && state.hayModelos && !state.generando

  async function enviar() {
    if (!puedeEnviar || controladorRef.current || texto.trim() === '') return

    const textoLimpio = texto
    setTexto('')
    if (textareaRef.current) {
      textareaRef.current.style.height = ''
    }

    const ajustes = leerAjustesStorage()

    dispatch({ type: 'ADD_USER_MSG', texto: textoLimpio })
    dispatch({ type: 'ADD_ASSISTANT_MSG' })
    dispatch({ type: 'SET_GENERANDO', valor: true })

    const controller = new AbortController()
    controladorRef.current = controller

    const mensajesParaApi = [
      ...state.mensajes,
      { role: 'user', content: textoLimpio },
    ]
      .filter(mensajeConTexto)
      .map((m) => ({ role: m.role, content: m.content }))

    const peticion = {
      model: state.modeloActual,
      messages: mensajesParaApi,
    }
    if (ajustes.system?.trim()) peticion.system = ajustes.system
    const options = {}
    if (ajustes.temperature !== null && ajustes.temperature !== undefined) {
      options.temperature = ajustes.temperature
    }
    if (ajustes.num_ctx !== null && ajustes.num_ctx !== undefined) {
      options.num_ctx = ajustes.num_ctx
    }
    if (Object.keys(options).length) peticion.options = options

    let pendiente = ''
    let timerId = null

    const flushPendiente = () => {
      if (timerId !== null) {
        clearTimeout(timerId)
        timerId = null
      }
      if (pendiente && controladorRef.current === controller) {
        const trozo = pendiente
        pendiente = ''
        dispatch({ type: 'UPDATE_LAST_ASSISTANT', chunk: trozo })
      } else {
        pendiente = ''
      }
    }

    const encolarChunk = (chunk) => {
      pendiente += chunk
      if (timerId === null) {
        timerId = setTimeout(() => {
          timerId = null
          if (pendiente && controladorRef.current === controller) {
            const trozo = pendiente
            pendiente = ''
            dispatch({ type: 'UPDATE_LAST_ASSISTANT', chunk: trozo })
          }
        }, INTERVALO_CHUNKS_MS)
      }
    }

    const procesarLineas = (lineas) => {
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
          flushPendiente()
          if (controladorRef.current === controller) {
            dispatch({ type: 'SET_ASSISTANT_ERROR', error: obj.error })
          }
          continue
        }
        const chunk = obj.message?.content ?? ''
        if (chunk) encolarChunk(chunk)
      }
    }

    try {
      const resp = await enviarChat(peticion, controller.signal)
      if (controladorRef.current !== controller) return

      if (!resp.ok || !resp.body) {
        let datos = {}
        try {
          datos = await resp.json()
        } catch {
          datos = {}
        }
        if (controladorRef.current === controller) {
          dispatch({
            type: 'SET_ASSISTANT_ERROR',
            error:
              typeof datos.error === 'string'
                ? datos.error
                : 'No se pudo obtener la respuesta.',
          })
        }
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
        procesarLineas(lineas)
      }

      const restante = buffer + decoder.decode()
      if (restante) {
        procesarLineas(restante.split(/\r?\n/))
      }
      flushPendiente()
    } catch (error) {
      flushPendiente()
      if (error?.name === 'AbortError' || controladorRef.current !== controller) {
        return
      }
      dispatch({
        type: 'SET_ASSISTANT_ERROR',
        error: 'Se cortó la conexión con Ollama.',
      })
    } finally {
      if (timerId !== null) {
        clearTimeout(timerId)
        timerId = null
      }
      if (controladorRef.current === controller) {
        controladorRef.current = null
        dispatch({ type: 'SET_GENERANDO', valor: false })
      }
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
