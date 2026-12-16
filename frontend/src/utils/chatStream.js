/**
 * Ejecución compartida del streaming NDJSON de chat con batching de chunks y medición de tiempo.
 */
import { enviarChat } from '../services/api'
import { crearParserNdjson } from './ndjson'

const INTERVALO_CHUNKS_MS = 60

export async function ejecutarStreamChat({
  peticion,
  controller,
  controladorRef,
  dispatch,
}) {
  const inicioMs = performance.now()
  let pendiente = ''
  let timerId = null
  let totalDurationNs = null
  let huboErrorStream = false
  let huboRespuesta = false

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
    huboRespuesta = true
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

  const procesarEventos = (eventos) => {
    for (const ev of eventos) {
      if (ev.error) {
        huboErrorStream = true
        flushPendiente()
        if (controladorRef.current === controller) {
          dispatch({ type: 'SET_ASSISTANT_ERROR', error: ev.error })
        }
        continue
      }
      if (ev.content) {
        encolarChunk(ev.content)
      }
      if (ev.done && ev.totalDurationNs !== null) {
        totalDurationNs = ev.totalDurationNs
      }
    }
  }

  const registrarDuracion = () => {
    if (controladorRef.current !== controller) return
    if (huboErrorStream && !huboRespuesta) return
    const duracionSegundos =
      totalDurationNs !== null
        ? totalDurationNs / 1e9
        : (performance.now() - inicioMs) / 1000
    dispatch({ type: 'SET_ASSISTANT_DURATION', duracionSegundos })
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

    const reader = resp.body.getReader()
    const decoder = new TextDecoder()
    const parser = crearParserNdjson()

    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      procesarEventos(parser.alimentar(decoder.decode(value, { stream: true })))
    }

    const cola = decoder.decode()
    if (cola) {
      procesarEventos(parser.alimentar(cola))
    }
    procesarEventos(parser.finalizar())
    flushPendiente()
    registrarDuracion()
  } catch (error) {
    flushPendiente()
    if (error?.name === 'AbortError') {
      registrarDuracion()
      return
    }
    if (controladorRef.current !== controller) {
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
