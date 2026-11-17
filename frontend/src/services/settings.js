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
      return { system: SYSTEM_POR_DEFECTO, temperature: 0.2, num_ctx: 4096 }
    return {
      system: normalizarSystem(datos.system),
      temperature:
        typeof datos.temperature === 'number'
          ? datos.temperature
          : datos.temperature === null
            ? null
            : 0.2,
      num_ctx:
        typeof datos.num_ctx === 'number'
          ? datos.num_ctx
          : datos.num_ctx === null
            ? null
            : 4096,
    }
  } catch {
    return { system: SYSTEM_POR_DEFECTO, temperature: 0.2, num_ctx: 4096 }
  }
}
