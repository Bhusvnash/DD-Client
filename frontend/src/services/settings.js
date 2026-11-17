/**
 * Lectura y escritura de los ajustes del usuario (system prompt, temperature, num_ctx)
 * almacenados en sessionStorage.
 */
// src/services/settings.js
import { SYSTEM_POR_DEFECTO, normalizarSystem } from './api'

export const CLAVE_AJUSTES = 'ollamaClient.ajustes'

export function leerAjustesStorage() {
  try {
    const datos = JSON.parse(sessionStorage.getItem(CLAVE_AJUSTES))
    if (!datos || typeof datos !== 'object')
      return { system: SYSTEM_POR_DEFECTO, temperature: null, num_ctx: null }
    return {
      system: normalizarSystem(datos.system),
      temperature:
        typeof datos.temperature === 'number' ? datos.temperature : null,
      num_ctx: typeof datos.num_ctx === 'number' ? datos.num_ctx : null,
    }
  } catch {
    return { system: SYSTEM_POR_DEFECTO, temperature: null, num_ctx: null }
  }
}
