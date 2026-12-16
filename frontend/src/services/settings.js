/**
 * Lectura y escritura de los ajustes del usuario (system prompt, temperature, num_ctx)
 * almacenados en localStorage y sessionStorage.
 */
// src/services/settings.js

export const CLAVE_AJUSTES = 'ollamaClient.ajustes'
export const CLAVE_DEFAULTS = 'ollamaClient.v2.defaults'

const DEFAULTS_BASE = { system: '', temperature: null, num_ctx: null }

function normalizarAjustes(datos, fallback) {
  if (!datos || typeof datos !== 'object') return { ...fallback }
  return {
    system: typeof datos.system === 'string' ? datos.system : fallback.system,
    temperature:
      typeof datos.temperature === 'number'
        ? datos.temperature
        : datos.temperature === null
          ? null
          : fallback.temperature,
    num_ctx:
      typeof datos.num_ctx === 'number'
        ? datos.num_ctx
        : datos.num_ctx === null
          ? null
          : fallback.num_ctx,
  }
}

export function leerDefaults() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE_DEFAULTS))
    return normalizarAjustes(datos, DEFAULTS_BASE)
  } catch {
    return { ...DEFAULTS_BASE }
  }
}

export function leerAjustesStorage() {
  const defaults = leerDefaults()
  try {
    const datos = JSON.parse(sessionStorage.getItem(CLAVE_AJUSTES))
    return normalizarAjustes(datos, defaults)
  } catch {
    return defaults
  }
}

export function guardarAjustes(ajustes) {
  const normalizados = normalizarAjustes(ajustes, DEFAULTS_BASE)
  const json = JSON.stringify(normalizados)
  localStorage.setItem(CLAVE_DEFAULTS, json)
  sessionStorage.setItem(CLAVE_AJUSTES, json)
  return normalizados
}
