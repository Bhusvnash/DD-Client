/**
 * Servicios HTTP con la API del backend para estado, configuración, modelos, recursos, chat y charlas.
 */

export const mensajeConTexto = (m) =>
  (m.role === 'user' || m.role === 'assistant') &&
  typeof m.content === 'string' &&
  m.content.trim() !== ''

export const hayTextoEnMensajes = (mensajes) => mensajes.some(mensajeConTexto)

async function pedirJson(url, opciones, errorPorDefecto) {
  const resp = await fetch(url, opciones)
  let datos
  try {
    datos = await resp.json()
  } catch {
    datos = null
  }
  if (!resp.ok || (datos && typeof datos.error === 'string')) {
    throw new Error(
      typeof datos?.error === 'string' ? datos.error : errorPorDefecto
    )
  }
  return datos
}

export function obtenerEstado() {
  return pedirJson(
    '/api/estado',
    undefined,
    'No se pudo consultar el estado de Ollama.'
  )
}

export function obtenerConfiguracion() {
  return pedirJson(
    '/api/configuracion',
    undefined,
    'No se pudo leer la configuración de Ollama.'
  )
}

export function guardarConfiguracion(ollamaBaseUrl) {
  return pedirJson(
    '/api/configuracion',
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ollamaBaseUrl }),
    },
    'No se pudo guardar la URL de Ollama.'
  )
}

export async function obtenerModelos() {
  const datos = await pedirJson(
    '/api/modelos',
    undefined,
    'No se pudieron leer los modelos.'
  )
  return Array.isArray(datos) ? datos : []
}

export async function obtenerPs() {
  const datos = await pedirJson(
    '/api/ps',
    undefined,
    'No se pudieron leer los modelos en memoria.'
  )
  return Array.isArray(datos) ? datos : []
}

export async function obtenerEstadoModelos() {
  const datos = await pedirJson(
    '/api/modelos/estado',
    undefined,
    'No se pudieron leer los modelos.'
  )
  return Array.isArray(datos) ? datos : []
}

export function obtenerDetalleModelo(nombre) {
  return pedirJson(
    `/api/modelos/detalle?nombre=${encodeURIComponent(nombre)}`,
    undefined,
    'No se pudieron obtener los detalles del modelo.'
  )
}

export function detenerModelo(model) {
  return pedirJson(
    '/api/modelos/detener',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model }),
    },
    'No se pudo detener el modelo.'
  )
}

export function obtenerRecursos() {
  return pedirJson(
    '/api/recursos',
    undefined,
    'No se pudieron leer los recursos del equipo.'
  )
}

export const enviarChat = (peticion, signal) => {
  return fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(peticion),
    signal,
  })
}

export async function obtenerCharlas() {
  const datos = await pedirJson(
    '/api/charlas',
    undefined,
    'No se pudieron listar las charlas guardadas.'
  )
  return Array.isArray(datos) ? datos : []
}

export function obtenerCharla(id) {
  return pedirJson(
    `/api/charlas/${encodeURIComponent(id)}`,
    undefined,
    'No se pudo cargar la charla seleccionada.'
  )
}

export async function exportarCharla({ id, titulo, messages }) {
  const cuerpo = {
    titulo: typeof titulo === 'string' ? titulo.trim() : '',
    messages: messages
      .filter(mensajeConTexto)
      .map((m) => ({ role: m.role, content: m.content })),
  }
  if (id) cuerpo.id = id

  const datos = await pedirJson(
    '/api/exportar',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo),
    },
    'No se pudo guardar el archivo.'
  )
  return datos ?? {}
}
