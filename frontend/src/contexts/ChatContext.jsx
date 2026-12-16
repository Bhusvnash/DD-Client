/**
 * Contexto y proveedor global del estado del chat (mensajes, modelos, estado de generación y abort controller).
 */
// src/contexts/ChatContext.jsx
import {
  createContext,
  useContext,
  useReducer,
  useRef,
  useState,
  useEffect,
  useCallback,
} from 'react'
import {
  exportarCharla,
  hayTextoEnMensajes,
  obtenerEstado,
  obtenerModelos,
} from '../services/api'
import DiscardModal from '../components/DiscardModal'
import ExportDialog from '../components/ExportDialog'

const ChatContext = createContext(null)

const INITIAL = {
  mensajes: [],
  sinExportar: false,
  generando: false,
  estadoOllama: 'cargando',
  ollamaUrl: '',
  hayModelos: false,
  modelos: [],
  modeloActual: '',
}

function reducer(state, action) {
  switch (action.type) {
    case 'SET_OLLAMA_CARGANDO':
      return { ...state, estadoOllama: 'cargando' }

    case 'SET_OLLAMA_INACTIVO':
      return {
        ...state,
        estadoOllama: 'inactivo',
        ...(action.url !== undefined ? { ollamaUrl: action.url } : {}),
      }

    case 'SET_OLLAMA_ACTIVO': {
      const modeloValido = action.modelos.includes(state.modeloActual)
      const modeloActual = modeloValido
        ? state.modeloActual
        : action.preferido && action.modelos.includes(action.preferido)
          ? action.preferido
          : (action.modelos[0] ?? '')

      return {
        ...state,
        estadoOllama: 'activo',
        ollamaUrl: action.url ?? state.ollamaUrl,
        modelos: action.modelos,
        hayModelos: action.modelos.length > 0,
        modeloActual,
      }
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

    default:
      return state
  }
}

function hayCharlaSinExportar(state) {
  return Boolean(state.sinExportar) && hayTextoEnMensajes(state.mensajes)
}

export function ChatProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, INITIAL)
  const controladorRef = useRef(null)
  const permitirSalidaRef = useRef(false)
  const consultaIdRef = useRef(0)
  const exportandoRef = useRef(false)

  // Estado del modal de descarte (RF-11)
  const [descarteAbierto, setDescarteAbierto] = useState(false)
  const [descarteAccion, setDescarteAccion] = useState(null) // 'nueva' | 'recargar'

  // Estado de exportación y su modal (RF-09)
  const [exportando, setExportando] = useState(false)
  const [exportModalAbierto, setExportModalAbierto] = useState(false)
  const [exportRuta, setExportRuta] = useState('')
  const [exportError, setExportError] = useState('')

  const tieneSinExportar = hayCharlaSinExportar(state)

  const cargarEstadoOllama = useCallback(async () => {
    const id = ++consultaIdRef.current
    try {
      const datos = await obtenerEstado()
      if (consultaIdRef.current !== id) return

      const url = typeof datos?.baseUrl === 'string' ? datos.baseUrl : ''
      const activo = datos?.ollama === 'activo' || datos?.ollama === 'iniciado'
      if (!activo) {
        dispatch({ type: 'SET_OLLAMA_INACTIVO', url })
        return
      }

      const modelos = await obtenerModelos()
      if (consultaIdRef.current !== id) return
      const nombres = modelos
        .map((m) => m?.name || m?.model || '')
        .filter(Boolean)
      dispatch({
        type: 'SET_OLLAMA_ACTIVO',
        url,
        modelos: nombres,
        preferido: '',
      })
    } catch {
      if (consultaIdRef.current !== id) return
      dispatch({ type: 'SET_OLLAMA_INACTIVO' })
    }
  }, [])

  useEffect(() => {
    cargarEstadoOllama()
  }, [cargarEstadoOllama])

  const reintentarOllama = useCallback(() => {
    dispatch({ type: 'SET_OLLAMA_CARGANDO' })
    cargarEstadoOllama()
  }, [cargarEstadoOllama])

  const vaciarCharla = useCallback(() => {
    if (controladorRef.current) {
      controladorRef.current.abort()
      controladorRef.current = null
    }
    dispatch({ type: 'VACIAR' })
  }, [])

  const pedirDescarte = useCallback((accion) => {
    setDescarteAccion(accion)
    setDescarteAbierto(true)
  }, [])

  const cancelarDescarte = useCallback(() => {
    setDescarteAbierto(false)
    setDescarteAccion(null)
  }, [])

  const confirmarDescarte = useCallback(() => {
    const accion = descarteAccion
    setDescarteAbierto(false)
    setDescarteAccion(null)
    if (accion === 'recargar') {
      permitirSalidaRef.current = true
      dispatch({ type: 'MARCAR_EXPORTADA' })
      window.location.reload()
      return
    }
    vaciarCharla()
  }, [descarteAccion, vaciarCharla])

  const exportar = useCallback(async () => {
    if (exportandoRef.current) return false
    exportandoRef.current = true
    setExportando(true)
    setExportError('')
    try {
      const datos = await exportarCharla(state.mensajes)
      setExportRuta(datos.ruta ?? '')
      dispatch({ type: 'MARCAR_EXPORTADA' })
      setExportModalAbierto(true)
      return true
    } catch (err) {
      setExportError(err.message)
      return false
    } finally {
      exportandoRef.current = false
      setExportando(false)
    }
  }, [state.mensajes])

  const exportarDesdeDescarte = useCallback(async () => {
    const ok = await exportar()
    if (ok) {
      setDescarteAbierto(false)
      setDescarteAccion(null)
    }
  }, [exportar])

  const ejecutarNuevaCharla = useCallback(() => {
    if (hayCharlaSinExportar(state)) {
      pedirDescarte('nueva')
    } else {
      vaciarCharla()
    }
  }, [state, pedirDescarte, vaciarCharla])

  // Interceptar F5 y Ctrl+R / Cmd+R (RF-11 CA1)
  useEffect(() => {
    const onKeyDown = (evento) => {
      const recarga =
        evento.key === 'F5' ||
        ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === 'r')
      if (!recarga || !tieneSinExportar) return
      evento.preventDefault()
      pedirDescarte('recargar')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [tieneSinExportar, pedirDescarte])

  // Interceptar beforeunload (RF-11 CA3)
  useEffect(() => {
    function onBeforeUnload(evento) {
      if (permitirSalidaRef.current || !tieneSinExportar) return
      evento.preventDefault()
      evento.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [tieneSinExportar])

  return (
    <ChatContext.Provider
      value={{
        state,
        dispatch,
        controladorRef,
        exportar,
        exportando,
        exportError,
        ejecutarNuevaCharla,
        reintentarOllama,
      }}
    >
      {children}
      <DiscardModal
        abierto={descarteAbierto}
        exportando={exportando}
        onCancelar={cancelarDescarte}
        onExportar={exportarDesdeDescarte}
        onConfirmar={confirmarDescarte}
      />
      <ExportDialog
        abierto={exportModalAbierto}
        ruta={exportRuta}
        onClose={() => setExportModalAbierto(false)}
      />
    </ChatContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useChat() {
  const ctx = useContext(ChatContext)
  if (!ctx) throw new Error('useChat debe usarse dentro de un ChatProvider')
  return ctx
}
