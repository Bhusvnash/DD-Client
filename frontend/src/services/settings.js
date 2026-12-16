/**
 * Lectura y escritura de ajustes del usuario (system prompt, temperature, num_ctx, keep_alive)
 * y presets reutilizables en localStorage y sessionStorage.
 */

export const CLAVE_AJUSTES = 'ollamaClient.ajustes'
export const CLAVE_DEFAULTS = 'ollamaClient.v2.defaults'
export const CLAVE_PRESETS = 'ollamaClient.v2.presets'

export const SYSTEM_FABRICA =
  'Eres un asistente experto y preciso. Responde en español de forma clara, directa y estructurada, adaptando el detalle al nivel de la pregunta. Incluye ejemplos breves y concretos cuando ayuden a entender la solución; si falta contexto o no estás seguro de algo, indícalo en lugar de suponerlo.'

export const DEFAULTS_FABRICA = {
  system: SYSTEM_FABRICA,
  temperature: null,
  num_ctx: null,
  keep_alive: '10m',
}

export const KEEP_ALIVE_SUGERENCIAS = ['5m', '10m', '30m', '1h', '0', '-1']

const REGEX_DURACION_OLLAMA = /^(?:0|-1|\d+(?:\.\d+)?(?:ns|us|µs|ms|s|m|h)?)$/

export function esKeepAliveValido(valor) {
  if (typeof valor !== 'string') return false
  const limpio = valor.trim()
  if (!limpio) return false
  return REGEX_DURACION_OLLAMA.test(limpio)
}

function normalizarTemperature(valor, fallback) {
  if (valor === null) return null
  if (typeof valor === 'number' && Number.isFinite(valor) && valor >= 0 && valor <= 2) {
    return valor
  }
  return fallback
}

function normalizarNumCtx(valor, fallback) {
  if (valor === null) return null
  if (typeof valor === 'number' && Number.isInteger(valor) && valor >= 256) {
    return valor
  }
  return fallback
}

export function normalizarAjustes(datos, fallback = DEFAULTS_FABRICA) {
  if (!datos || typeof datos !== 'object') return { ...fallback }
  const keepAliveLimpio =
    typeof datos.keep_alive === 'string' ? datos.keep_alive.trim() : ''

  return {
    system: typeof datos.system === 'string' ? datos.system : fallback.system,
    temperature: normalizarTemperature(datos.temperature, fallback.temperature),
    num_ctx: normalizarNumCtx(datos.num_ctx, fallback.num_ctx),
    keep_alive: esKeepAliveValido(keepAliveLimpio)
      ? keepAliveLimpio
      : fallback.keep_alive,
  }
}

export function leerDefaults() {
  try {
    const raw = localStorage.getItem(CLAVE_DEFAULTS)
    if (!raw) return { ...DEFAULTS_FABRICA }
    const datos = JSON.parse(raw)
    return normalizarAjustes(datos, DEFAULTS_FABRICA)
  } catch {
    return { ...DEFAULTS_FABRICA }
  }
}

export function leerAjustesStorage() {
  const defaults = leerDefaults()
  try {
    const raw = sessionStorage.getItem(CLAVE_AJUSTES)
    if (!raw) return defaults
    const datos = JSON.parse(raw)
    return normalizarAjustes(datos, defaults)
  } catch {
    return defaults
  }
}

export function guardarAjustesSesion(ajustes) {
  const normalizados = normalizarAjustes(ajustes, leerDefaults())
  sessionStorage.setItem(CLAVE_AJUSTES, JSON.stringify(normalizados))
  return normalizados
}

export function guardarDefaults(ajustes) {
  const normalizados = normalizarAjustes(ajustes, DEFAULTS_FABRICA)
  const json = JSON.stringify(normalizados)
  localStorage.setItem(CLAVE_DEFAULTS, json)
  sessionStorage.setItem(CLAVE_AJUSTES, json)
  return normalizados
}

export function restablecerDefaultsFabrica() {
  const json = JSON.stringify(DEFAULTS_FABRICA)
  localStorage.setItem(CLAVE_DEFAULTS, json)
  sessionStorage.setItem(CLAVE_AJUSTES, json)
  return { ...DEFAULTS_FABRICA }
}

export function guardarAjustes(ajustes) {
  return guardarDefaults(ajustes)
}

function generarIdPreset() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `preset-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function normalizarPreset(item) {
  if (!item || typeof item !== 'object') return null
  const nombre = typeof item.nombre === 'string' ? item.nombre.trim() : ''
  if (!nombre) return null

  const ajustes = normalizarAjustes(item, DEFAULTS_FABRICA)
  return {
    id:
      typeof item.id === 'string' && item.id.trim()
        ? item.id.trim()
        : generarIdPreset(),
    nombre,
    modelo: typeof item.modelo === 'string' ? item.modelo.trim() : '',
    ...ajustes,
  }
}

function escribirPresets(lista) {
  localStorage.setItem(CLAVE_PRESETS, JSON.stringify(lista))
  return lista
}

export function leerPresets() {
  try {
    const raw = localStorage.getItem(CLAVE_PRESETS)
    if (!raw) return []
    const datos = JSON.parse(raw)
    if (!Array.isArray(datos)) return []
    return datos.map(normalizarPreset).filter(Boolean)
  } catch {
    return []
  }
}

export function crearPreset(preset) {
  const nombre = typeof preset?.nombre === 'string' ? preset.nombre.trim() : ''
  if (!nombre) {
    throw new Error('El nombre del preset es obligatorio.')
  }
  const nuevo = normalizarPreset({
    ...preset,
    id: generarIdPreset(),
    nombre,
  })
  const lista = [...leerPresets(), nuevo]
  escribirPresets(lista)
  return nuevo
}

export function actualizarPreset(id, cambios) {
  const lista = leerPresets()
  const idx = lista.findIndex((p) => p.id === id)
  if (idx === -1) return null

  const nombre =
    typeof cambios?.nombre === 'string'
      ? cambios.nombre.trim()
      : lista[idx].nombre
  if (!nombre) {
    throw new Error('El nombre del preset es obligatorio.')
  }

  const actualizado = normalizarPreset({
    ...lista[idx],
    ...cambios,
    id,
    nombre,
  })
  const nuevaLista = lista.map((p, i) => (i === idx ? actualizado : p))
  escribirPresets(nuevaLista)
  return actualizado
}

export function eliminarPreset(id) {
  const nuevaLista = leerPresets().filter((p) => p.id !== id)
  return escribirPresets(nuevaLista)
}
