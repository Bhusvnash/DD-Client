import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ChatProvider,
  INITIAL,
  chatReducer,
  hayCharlaSinExportar,
  useChat,
} from './ChatContext'

describe('chatReducer y hayCharlaSinExportar', () => {
  it('agrega mensajes, acumula streaming y registra duración sin romper el estado previo', () => {
    let state = chatReducer(INITIAL, { type: 'ADD_USER_MSG', texto: 'Hola' })
    state = chatReducer(state, { type: 'ADD_ASSISTANT_MSG' })
    state = chatReducer(state, { type: 'UPDATE_LAST_ASSISTANT', chunk: 'Buenas' })
    state = chatReducer(state, {
      type: 'SET_ASSISTANT_DURATION',
      duracionSegundos: 1.8,
    })

    expect(state.mensajes).toHaveLength(2)
    expect(state.mensajes[0].content).toBe('Hola')
    expect(state.mensajes[1].content).toBe('Buenas')
    expect(state.mensajes[1].duracionSegundos).toBe(1.8)
    expect(hayCharlaSinExportar(state)).toBe(true)
  })

  it('edita un mensaje de usuario y descarta todos los mensajes posteriores', () => {
    let state = chatReducer(INITIAL, { type: 'ADD_USER_MSG', texto: 'Pregunta 1' })
    state = chatReducer(state, { type: 'ADD_ASSISTANT_MSG' })
    state = chatReducer(state, { type: 'UPDATE_LAST_ASSISTANT', chunk: 'Resp 1' })
    state = chatReducer(state, { type: 'ADD_USER_MSG', texto: 'Pregunta 2' })
    state = chatReducer(state, { type: 'ADD_ASSISTANT_MSG' })
    state = chatReducer(state, { type: 'UPDATE_LAST_ASSISTANT', chunk: 'Resp 2' })
    state = chatReducer(state, {
      type: 'MARCAR_EXPORTADA',
      id: '2026-12-16_10-00-00',
      titulo: 'Prueba',
    })

    expect(hayCharlaSinExportar(state)).toBe(false)

    state = chatReducer(state, {
      type: 'EDITAR_MENSAJE_USUARIO',
      indice: 0,
      texto: 'Pregunta 1 editada',
    })

    expect(state.mensajes).toHaveLength(1)
    expect(state.mensajes[0].role).toBe('user')
    expect(state.mensajes[0].content).toBe('Pregunta 1 editada')
    expect(state.sinExportar).toBe(true)
    expect(hayCharlaSinExportar(state)).toBe(true)
  })

  it('carga una charla .md sin inventar duración y limpia sinExportar', () => {
    const state = chatReducer(INITIAL, {
      type: 'CARGAR_CHARLA',
      id: '2026-12-16_12-00-00',
      titulo: 'Charla guardada',
      mensajes: [
        { role: 'user', content: 'Hola' },
        { role: 'assistant', content: 'Hola de vuelta' },
      ],
    })

    expect(state.charlaId).toBe('2026-12-16_12-00-00')
    expect(state.charlaTitulo).toBe('Charla guardada')
    expect(state.sinExportar).toBe(false)
    expect(state.mensajes[1].duracionSegundos).toBeUndefined()
    expect(hayCharlaSinExportar(state)).toBe(false)
  })
})

function HarnessDescarte() {
  const { state, dispatch, seleccionarCharla } = useChat()
  return createElement(
    'div',
    null,
    createElement(
      'button',
      {
        type: 'button',
        id: 'btn-test-agregar',
        onClick: () =>
          dispatch({ type: 'ADD_USER_MSG', texto: 'Borrador sin guardar' }),
      },
      'Agregar'
    ),
    createElement(
      'button',
      {
        type: 'button',
        id: 'btn-test-cargar',
        onClick: () => seleccionarCharla('2026-12-16_10-00-00'),
      },
      'Cargar vieja'
    ),
    createElement('div', { id: 'test-charla-id' }, state.charlaId ?? ''),
    createElement('div', { id: 'test-charla-titulo' }, state.charlaTitulo),
    createElement(
      'div',
      { id: 'test-mensajes' },
      state.mensajes.map((m) => m.content).join('|')
    )
  )
}

describe('ChatProvider flujo descarte y cambio a historial', () => {
  const originalFetch = globalThis.fetch
  const originalActEnv = globalThis.IS_REACT_ACT_ENVIRONMENT
  let contenedor = null
  let root = null

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root.unmount()
      })
      root = null
    }
    if (contenedor) {
      contenedor.remove()
      contenedor = null
    }
    globalThis.fetch = originalFetch
    globalThis.IS_REACT_ACT_ENVIRONMENT = originalActEnv
  })

  it('al confirmar Descartar y continuar carga la charla seleccionada del historial', async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true

    const fetchMock = vi.fn(async (url) => {
      if (url === '/api/estado') {
        return {
          ok: true,
          json: async () => ({
            ollama: 'activo',
            baseUrl: 'http://127.0.0.1:11434',
          }),
        }
      }
      if (url === '/api/modelos') {
        return { ok: true, json: async () => [{ name: 'qwen2.5:7b' }] }
      }
      if (String(url).startsWith('/api/modelos/detalle')) {
        return { ok: true, json: async () => ({ nombre: 'qwen2.5:7b' }) }
      }
      if (url === '/api/charlas') {
        return {
          ok: true,
          json: async () => [
            {
              id: '2026-12-16_10-00-00',
              archivo: '2026-12-16_10-00-00_charla-vieja.md',
              titulo: 'charla-vieja',
            },
          ],
        }
      }
      if (url === '/api/charlas/2026-12-16_10-00-00') {
        return {
          ok: true,
          json: async () => ({
            id: '2026-12-16_10-00-00',
            archivo: '2026-12-16_10-00-00_charla-vieja.md',
            titulo: 'charla-vieja',
            messages: [
              { role: 'user', content: 'Pregunta anterior' },
              { role: 'assistant', content: 'Respuesta anterior' },
            ],
          }),
        }
      }
      return { ok: false, json: async () => ({ error: 'No encontrado' }) }
    })
    globalThis.fetch = fetchMock

    contenedor = document.createElement('div')
    document.body.appendChild(contenedor)
    root = createRoot(contenedor)

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ['/'] },
          createElement(ChatProvider, null, createElement(HarnessDescarte))
        )
      )
    })

    await act(async () => {
      contenedor.querySelector('#btn-test-agregar').click()
    })
    expect(contenedor.querySelector('#test-mensajes').textContent).toBe(
      'Borrador sin guardar'
    )

    await act(async () => {
      contenedor.querySelector('#btn-test-cargar').click()
    })

    expect(contenedor.querySelector('#modal-sin-exportar')).not.toBeNull()

    await act(async () => {
      contenedor.querySelector('#btn-confirmar-descarte').click()
      await new Promise((r) => setTimeout(r, 0))
    })

    expect(contenedor.querySelector('#modal-sin-exportar')).toBeNull()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/charlas/2026-12-16_10-00-00',
      undefined
    )
    expect(contenedor.querySelector('#test-charla-id').textContent).toBe(
      '2026-12-16_10-00-00'
    )
    expect(contenedor.querySelector('#test-charla-titulo').textContent).toBe(
      'charla-vieja'
    )
    expect(contenedor.querySelector('#test-mensajes').textContent).toBe(
      'Pregunta anterior|Respuesta anterior'
    )
  })
})
