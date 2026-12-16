import { beforeEach, describe, expect, it } from 'vitest'
import {
  CLAVE_AJUSTES,
  CLAVE_DEFAULTS,
  CLAVE_PRESETS,
  DEFAULTS_FABRICA,
  SYSTEM_FABRICA,
  actualizarPreset,
  crearPreset,
  eliminarPreset,
  esKeepAliveValido,
  guardarDefaults,
  leerAjustesStorage,
  leerDefaults,
  leerPresets,
  restablecerDefaultsFabrica,
} from './settings'

describe('settings.js', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })

  it('devuelve defaults de fábrica con system genérico y keep_alive "10m"', () => {
    const defaults = leerDefaults()
    expect(defaults).toEqual({
      system: SYSTEM_FABRICA,
      temperature: null,
      num_ctx: null,
      keep_alive: '10m',
    })
    expect(leerAjustesStorage()).toEqual(DEFAULTS_FABRICA)
  })

  it('persiste defaults personalizados y permite restablecer fábrica', () => {
    guardarDefaults({
      system: 'Responde breve',
      temperature: 0.3,
      num_ctx: 4096,
      keep_alive: '30m',
    })

    expect(leerDefaults()).toEqual({
      system: 'Responde breve',
      temperature: 0.3,
      num_ctx: 4096,
      keep_alive: '30m',
    })

    const restablecidos = restablecerDefaultsFabrica()
    expect(restablecidos).toEqual(DEFAULTS_FABRICA)
    expect(leerDefaults()).toEqual(DEFAULTS_FABRICA)
  })

  it('valida keep_alive correctamente', () => {
    expect(esKeepAliveValido('10m')).toBe(true)
    expect(esKeepAliveValido('1h')).toBe(true)
    expect(esKeepAliveValido('0')).toBe(true)
    expect(esKeepAliveValido('-1')).toBe(true)
    expect(esKeepAliveValido('')).toBe(false)
    expect(esKeepAliveValido('abc')).toBe(false)
  })

  it('realiza CRUD de presets y tolera JSON corrupto en storage', () => {
    localStorage.setItem(CLAVE_DEFAULTS, '{json roto')
    sessionStorage.setItem(CLAVE_AJUSTES, '{json roto')
    localStorage.setItem(CLAVE_PRESETS, 'no-valido')

    expect(leerAjustesStorage()).toEqual(DEFAULTS_FABRICA)
    expect(leerPresets()).toEqual([])

    const creado = crearPreset({
      nombre: 'Código C#',
      modelo: 'qwen2.5:7b',
      system: 'Usa C# moderno',
      temperature: 0.2,
      num_ctx: 8192,
      keep_alive: '15m',
    })
    expect(creado.id).toBeTruthy()
    expect(leerPresets()).toHaveLength(1)

    const actualizado = actualizarPreset(creado.id, {
      nombre: 'Código C# estricto',
      keep_alive: '1h',
    })
    expect(actualizado.nombre).toBe('Código C# estricto')
    expect(actualizado.keep_alive).toBe('1h')

    const trasEliminar = eliminarPreset(creado.id)
    expect(trasEliminar).toEqual([])
    expect(leerPresets()).toEqual([])
  })
})
