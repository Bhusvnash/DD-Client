/**
 * Contexto y proveedor global del estado del chat (mensajes, modelos, estado de generación y abort controller).
 */
// src/contexts/ChatContext.jsx
import {
  createContext,
  useContext,
  useReducer,
  useRef,
} from 'react'

const ChatContext = createContext(null)

const INITIAL = {
  mensajes: [],
  sinExportar: false,
  generando: false,
  ollamaActivo: false,
  hayModelos: false,
  modelos: [],
  modeloActual: '',
}

function reducer(state, action) {
  switch (action.type) {
    case 'SET_OLLAMA':
      return { ...state, ollamaActivo: action.activo }
    case 'SET_MODELOS':
      return {
        ...state,
        modelos: action.modelos,
        hayModelos: action.modelos.length > 0,
        modeloActual:
          action.preferido && action.modelos.includes(action.preferido)
            ? action.preferido
            : (action.modelos[0] ?? ''),
      }
    case 'SET_MODELO':
      return { ...state, modeloActual: action.modelo }
    case 'ADD_USER_MSG':
      return {
        ...state,
        mensajes: [...state.mensajes, { role: 'user', content: action.texto }],
        sinExportar: true,
      }
    case 'ADD_ASSISTANT_MSG':
      return {
        ...state,
        mensajes: [...state.mensajes, { role: 'assistant', content: '' }],
      }
    case 'UPDATE_LAST_ASSISTANT':
      return {
        ...state,
        mensajes: state.mensajes.map((m, i) =>
          i === state.mensajes.length - 1 && m.role === 'assistant'
            ? { ...m, content: m.content + action.chunk }
            : m
        ),
        sinExportar: true,
      }
    case 'SET_ASSISTANT_ERROR':
      return {
        ...state,
        mensajes: state.mensajes.map((m, i) =>
          i === state.mensajes.length - 1 && m.role === 'assistant'
            ? { ...m, error: action.error }
            : m
        ),
      }
    case 'SET_GENERANDO':
      return { ...state, generando: action.valor }
    case 'VACIAR':
      return { ...state, mensajes: [], sinExportar: false, generando: false }
    case 'MARCAR_EXPORTADA':
      return { ...state, sinExportar: false }
    case 'RESTAURAR':
      return {
        ...state,
        mensajes: action.mensajes,
        sinExportar: action.sinExportar,
      }
    default:
      return state
  }
}

export function ChatProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, INITIAL)
  const controladorRef = useRef(null)

  return (
    <ChatContext.Provider value={{ state, dispatch, controladorRef }}>
      {children}
    </ChatContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useChat() {
  const ctx = useContext(ChatContext)
  if (!ctx) throw new Error('useChat debe usarse dentro de ChatProvider')
  return ctx
}
