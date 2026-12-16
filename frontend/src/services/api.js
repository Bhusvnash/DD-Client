/**
 * Servicios de comunicación HTTP con la API del backend para estado, modelos, chat y exportación.
 */
// src/services/api.js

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
  return pedirJson('/api/estado', undefined, 'No se pudo consultar el estado de Ollama.')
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

export const enviarChat = (peticion, signal) => {
  return fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(peticion),
    signal,
  })
}

export async function exportarCharla(mensajes) {
  const datos = await pedirJson(
    '/api/exportar',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: mensajes }),
    },
    'No se pudo guardar el archivo.'
  )
  return datos ?? {}
}
