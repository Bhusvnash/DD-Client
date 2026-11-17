/**
 * Servicios de comunicación HTTP con la API del backend para estado, modelos, chat y exportación.
 */
// src/services/api.js

export const SYSTEM_POR_DEFECTO = [
  '<role>',
  'Eres un ayudante capaz. Resuelves dudas de programación y también preguntas generales.',
  '</role>',
  '<instructions>',
  'Responde en español, directo y claro. La primera frase ya debe contestar.',
  'Cuando sirva, entrega el código completo y correcto, y explica solo lo que no se entiende al leerlo.',
  'Si hay varias formas, usa la más simple que resuelva el problema y nómbrala en una línea.',
  'Deja en su idioma original los nombres de código, los comandos y los términos técnicos.',
  '</instructions>',
  '<constraints>',
  'No des rodeos, introducciones ni cierres de cortesía.',
  'No repitas la pregunta ni hagas un resumen final, salvo que te lo pidan.',
  'Si falta un dato sin el cual no puedes responder, pregunta solo por ese dato.',
  '</constraints>',
].join('\n')

const SYSTEM_ANTERIOR = [
  '<role>',
  'Eres un asistente de código general.',
  '</role>',
  '<instructions>',
  'Tu trabajo es responder las preguntas de la manera más corta y simple.',
  'Prioriza el código.',
  'Responde siempre en español, a menos que sea un término técnico.',
  '</instructions>',
].join('\n')

export function normalizarSystem(texto) {
  if (texto === 'Responde en español.' || texto === SYSTEM_ANTERIOR)
    return SYSTEM_POR_DEFECTO
  return typeof texto === 'string' ? texto : SYSTEM_POR_DEFECTO
}

export async function obtenerEstado() {
  const resp = await fetch('/api/estado')
  if (!resp.ok) throw new Error('No se pudo consultar el estado de Ollama.')
  return resp.json()
}

export async function obtenerModelos() {
  const resp = await fetch('/api/modelos')
  let datos
  try {
    datos = await resp.json()
  } catch {
    datos = null
  }
  if (!resp.ok || (datos && typeof datos.error === 'string'))
    throw new Error(
      typeof datos?.error === 'string'
        ? datos.error
        : 'No se pudieron leer los modelos.'
    )
  return Array.isArray(datos) ? datos : []
}

export async function obtenerPs() {
  const resp = await fetch('/api/ps')
  let datos
  try {
    datos = await resp.json()
  } catch {
    datos = null
  }
  if (!resp.ok || (datos && typeof datos.error === 'string'))
    throw new Error(
      typeof datos?.error === 'string'
        ? datos.error
        : 'No se pudieron leer los modelos en memoria.'
    )
  return Array.isArray(datos) ? datos : []
}

export function enviarChat(peticion, signal) {
  return fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(peticion),
    signal,
  })
}

export async function exportarCharla(mensajes) {
  const resp = await fetch('/api/exportar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: mensajes }),
  })
  let datos
  try {
    datos = await resp.json()
  } catch {
    datos = {}
  }
  if (!resp.ok)
    throw new Error(
      typeof datos?.error === 'string'
        ? datos.error
        : 'No se pudo guardar el archivo.'
    )
  return datos
}
