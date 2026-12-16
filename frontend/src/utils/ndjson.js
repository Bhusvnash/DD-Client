/**
 * Parser incremental NDJSON para streams de Ollama (soporta líneas partidas y cierre sin salto final).
 */

function parsearLinea(linea) {
  const txt = linea.trim()
  if (!txt) return null

  let obj
  try {
    obj = JSON.parse(txt)
  } catch {
    return null
  }

  if (!obj || typeof obj !== 'object') return null

  return {
    content: typeof obj.message?.content === 'string' ? obj.message.content : '',
    error: typeof obj.error === 'string' && obj.error ? obj.error : null,
    done: Boolean(obj.done),
    totalDurationNs:
      typeof obj.total_duration === 'number' && Number.isFinite(obj.total_duration)
        ? obj.total_duration
        : null,
  }
}

export function crearParserNdjson() {
  let buffer = ''

  return {
    alimentar(texto) {
      if (typeof texto !== 'string' || !texto) return []
      buffer += texto
      const lineas = buffer.split(/\r?\n/)
      buffer = lineas.pop() ?? ''

      const eventos = []
      for (const linea of lineas) {
        const evento = parsearLinea(linea)
        if (evento) eventos.push(evento)
      }
      return eventos
    },

    finalizar() {
      if (!buffer) return []
      const lineas = buffer.split(/\r?\n/)
      buffer = ''

      const eventos = []
      for (const linea of lineas) {
        const evento = parsearLinea(linea)
        if (evento) eventos.push(evento)
      }
      return eventos
    },
  }
}
