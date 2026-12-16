/* eslint-disable react-refresh/only-export-components */
/**
 * Contexto y proveedor global del estado del chat, modelos, historial de charlas y modales.
 */
import {
  createContext,
  useContext,
  useReducer,
  useRef,
  useState,
  useEffect,
  useCallback,
} from 'react'
import { useNavigate } from 'react-router'
import {
  exportarCharla,
  hayTextoEnMensajes,
  mensajeConTexto,
  obtenerCharla,
  obtenerCharlas,
  obtenerDetalleModelo,
  obtenerEstado,
  obtenerModelos,
} from '../services/api'
import { leerAjustesStorage } from '../services/settings'
import { ejecutarStreamChat } from '../utils/chatStream'
import DiscardModal from '../components/DiscardModal'
import ExportDialog from '../components/ExportDialog'

const ChatContext = createContext(null)

let secuenciaMensaje = 1
function siguienteIdMensaje() {
  return `msg-${secuenciaMensaje++}`
}

export const INITIAL = {
  mensajes: [],
  sinExportar: false,
  generando: false,
  estadoOllama: 'cargando',
  ollamaDetalle: '',
  ollamaUrl: '',
  hayModelos: false,
  modelos: [],
  modeloActual: '',
  charlaId: null,
  charlaTitulo: '',
  charlas: [],
  cargandoCharlas: false,
  errorCharlas: '',
}

export function chatReducer(state, action) {
  switch (action.type) {
    case 'SET_OLLAMA_CARGANDO':
      return { ...state, estadoOllama: 'cargando', ollamaDetalle: '' }

    case 'SET_OLLAMA_INACTIVO':
      return {
        ...state,
        estadoOllama: 'inactivo',
        ollamaDetalle: action.detalle ?? '',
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
        ollamaDetalle: '',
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
        mensajes: [
          ...state.mensajes,
          {
            id: action.id ?? siguienteIdMensaje(),
            role: 'user',
            content: action.texto,
          },
        ],
        sinExportar: true,
      }

    case 'ADD_ASSISTANT_MSG':
      return {
        ...state,
        mensajes: [
          ...state.mensajes,
          {
            id: action.id ?? siguienteIdMensaje(),
            role: 'assistant',
            content: '',
          },
        ],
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

    case 'SET_ASSISTANT_DURATION':
      return {
        ...state,
        mensajes: state.mensajes.map((m, i) =>
          i === state.mensajes.length - 1 && m.role === 'assistant'
            ? { ...m, duracionSegundos: action.duracionSegundos }
            : m
        ),
      }

    case 'EDITAR_MENSAJE_USUARIO': {
      const idx = action.indice
      if (idx < 0 || idx >= state.mensajes.length) return state
      if (state.mensajes[idx]?.role !== 'user') return state

      const recortados = state.mensajes.slice(0, idx + 1).map((m, i) =>
        i === idx ? { ...m, content: action.texto } : m
      )
      return {
        ...state,
        mensajes: recortados,
        sinExportar: true,
      }
    }

    case 'SET_GENERANDO':
      return { ...state, generando: action.valor }

    case 'VACIAR':
      return {
        ...state,
        mensajes: [],
        sinExportar: false,
        generando: false,
        charlaId: null,
        charlaTitulo: '',
      }

    case 'MARCAR_EXPORTADA':
      return {
        ...state,
        sinExportar: false,
        ...(action.id !== undefined ? { charlaId: action.id } : {}),
        ...(action.titulo !== undefined ? { charlaTitulo: action.titulo } : {}),
      }

    case 'CARGAR_CHARLA': {
      const mensajes = Array.isArray(action.mensajes)
        ? action.mensajes.map((m) => ({
            id: siguienteIdMensaje(),
            role: m.role,
            content: typeof m.content === 'string' ? m.content : '',
          }))
        : []
      return {
        ...state,
        mensajes,
        sinExportar: false,
        generando: false,
        charlaId: action.id ?? null,
        charlaTitulo: action.titulo ?? '',
        errorCharlas: '',
      }
    }

    case 'SET_CHARLAS_CARGANDO':
      return { ...state, cargandoCharlas: true, errorCharlas: '' }

    case 'SET_CHARLAS':
      return {
        ...state,
        charlas: Array.isArray(action.charlas) ? action.charlas : [],
        cargandoCharlas: false,
        errorCharlas: '',
      }

    case 'SET_CHARLAS_ERROR':
      return {
        ...state,
        cargandoCharlas: false,
        errorCharlas: action.error ?? 'No se pudieron cargar las charlas.',
      }

    default:
      return state
  }
}

export function hayCharlaSinExportar(state) {
  return Boolean(state.sinExportar) && hayTextoEnMensajes(state.mensajes)
}

function construirPeticionChat(modelo, mensajesBase) {
  const ajustes = leerAjustesStorage()
  const mensajesParaApi = mensajesBase
    .filter(mensajeConTexto)
    .map((m) => ({ role: m.role, content: m.content }))

  const peticion = {
    model: modelo,
    messages: mensajesParaApi,
  }
  if (ajustes.system?.trim()) peticion.system = ajustes.system

  const options = {}
  if (ajustes.temperature !== null && ajustes.temperature !== undefined) {
    options.temperature = ajustes.temperature
  }
  if (ajustes.num_ctx !== null && ajustes.num_ctx !== undefined) {
    options.num_ctx = ajustes.num_ctx
  }
  if (Object.keys(options).length) peticion.options = options
  if (typeof ajustes.keep_alive === 'string' && ajustes.keep_alive.trim()) {
    peticion.keep_alive = ajustes.keep_alive.trim()
  }

  return peticion
}

export function ChatProvider({ children }) {
  const [state, dispatch] = useReducer(chatReducer, INITIAL)
  const navigate = useNavigate()
  const controladorRef = useRef(null)
  const permitirSalidaRef = useRef(false)
  const consultaIdRef = useRef(0)
  const exportandoRef = useRef(false)
  const descarteAccionRef = useRef(null)
  const accionPostExportarRef = useRef(null)
  const charlaCargaSeqRef = useRef(0)
  const detallesCacheRef = useRef(new Map())
  const toastTimerRef = useRef(null)

  const [cacheVersion, setCacheVersion] = useState(0)
  const [detalleModelo, setDetalleModelo] = useState(null)
  const [cargandoDetalleModelo, setCargandoDetalleModelo] = useState(false)
  const [errorDetalleModelo, setErrorDetalleModelo] = useState('')
  const [toastModelo, setToastModelo] = useState(null)

  // Estado del modal de descarte (RF-11)
  const [descarteAbierto, setDescarteAbierto] = useState(false)
  const [descarteAccion, setDescarteAccion] = useState(null) // { tipo: 'nueva' | 'recargar' | 'cargar', id?: string }

  // Estado de exportación y su modal (RF-V2-06)
  const [exportando, setExportando] = useState(false)
  const [exportModalAbierto, setExportModalAbierto] = useState(false)
  const [exportModo, setExportModo] = useState('titulo') // 'titulo' | 'confirmacion'
  const [exportRuta, setExportRuta] = useState('')
  const [exportError, setExportError] = useState('')

  const [cargandoCharlaId, setCargandoCharlaId] = useState(null)

  const tieneSinExportar = hayCharlaSinExportar(state)

  const cerrarToastModelo = useCallback(() => {
    if (toastTimerRef.current !== null) {
      clearTimeout(toastTimerRef.current)
      toastTimerRef.current = null
    }
    setToastModelo(null)
  }, [])

  const mostrarToastConAutocierre = useCallback((contenido) => {
    if (toastTimerRef.current !== null) {
      clearTimeout(toastTimerRef.current)
    }
    setToastModelo(contenido)
    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null
      setToastModelo(null)
    }, 5200)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        clearTimeout(toastTimerRef.current)
      }
    }
  }, [])

  const invalidarCacheDetalles = useCallback(() => {
    detallesCacheRef.current.clear()
    setDetalleModelo(null)
    setErrorDetalleModelo('')
    setCacheVersion((v) => v + 1)
  }, [])

  const cargarEstadoOllama = useCallback(async () => {
    const id = ++consultaIdRef.current
    try {
      const datos = await obtenerEstado()
      if (consultaIdRef.current !== id) return

      const url = typeof datos?.baseUrl === 'string' ? datos.baseUrl : ''
      const detalle = typeof datos?.detalle === 'string' ? datos.detalle : ''
      const activo = datos?.ollama === 'activo' || datos?.ollama === 'iniciado'
      if (!activo) {
        dispatch({ type: 'SET_OLLAMA_INACTIVO', url, detalle })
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
    } catch (err) {
      if (consultaIdRef.current !== id) return
      dispatch({
        type: 'SET_OLLAMA_INACTIVO',
        detalle: err?.message ?? '',
      })
    }
  }, [])

  const cargarCharlas = useCallback(async () => {
    dispatch({ type: 'SET_CHARLAS_CARGANDO' })
    try {
      const lista = await obtenerCharlas()
      dispatch({ type: 'SET_CHARLAS', charlas: lista })
    } catch (err) {
      dispatch({
        type: 'SET_CHARLAS_ERROR',
        error: err?.message ?? 'No se pudieron listar las charlas.',
      })
    }
  }, [])

  useEffect(() => {
    cargarEstadoOllama()
    cargarCharlas()
  }, [cargarEstadoOllama, cargarCharlas])

  useEffect(() => {
    if (state.estadoOllama !== 'activo' || !state.modeloActual) {
      return
    }

    let cancelado = false
    const nombreModelo = state.modeloActual

    async function cargarDetalle() {
      const enCache = detallesCacheRef.current.get(nombreModelo)
      if (enCache) {
        if (cancelado) return
        setDetalleModelo(enCache)
        setErrorDetalleModelo('')
        setCargandoDetalleModelo(false)
        mostrarToastConAutocierre({
          tipo: 'detalle',
          detalle: enCache,
        })
        return
      }

      setCargandoDetalleModelo(true)
      setErrorDetalleModelo('')
      try {
        const detalle = await obtenerDetalleModelo(nombreModelo)
        if (cancelado) return
        detallesCacheRef.current.set(nombreModelo, detalle)
        setDetalleModelo(detalle)
        setErrorDetalleModelo('')
        mostrarToastConAutocierre({
          tipo: 'detalle',
          detalle,
        })
      } catch (err) {
        if (cancelado) return
        const mensaje =
          err?.message || 'No se pudieron obtener los detalles del modelo.'
        setDetalleModelo(null)
        setErrorDetalleModelo(mensaje)
        mostrarToastConAutocierre({
          tipo: 'error',
          nombre: nombreModelo,
          error: mensaje,
        })
      } finally {
        if (!cancelado) setCargandoDetalleModelo(false)
      }
    }

    cargarDetalle()

    return () => {
      cancelado = true
    }
  }, [
    state.estadoOllama,
    state.modeloActual,
    cacheVersion,
    mostrarToastConAutocierre,
  ])

  const reintentarOllama = useCallback(() => {
    dispatch({ type: 'SET_OLLAMA_CARGANDO' })
    cargarEstadoOllama()
  }, [cargarEstadoOllama])

  const abortarStreamActivo = useCallback(() => {
    if (controladorRef.current) {
      controladorRef.current.abort()
      controladorRef.current = null
    }
  }, [])

  const vaciarCharla = useCallback(() => {
    abortarStreamActivo()
    dispatch({ type: 'VACIAR' })
  }, [abortarStreamActivo])

  const abrirCharlaPorId = useCallback(
    async (id) => {
      const seq = ++charlaCargaSeqRef.current
      abortarStreamActivo()
      setCargandoCharlaId(id)
      try {
        const charla = await obtenerCharla(id)
        if (charlaCargaSeqRef.current !== seq) return
        dispatch({
          type: 'CARGAR_CHARLA',
          id: charla.id,
          titulo: charla.titulo,
          mensajes: charla.messages,
        })
        navigate('/')
      } catch (err) {
        if (charlaCargaSeqRef.current !== seq) return
        dispatch({
          type: 'SET_CHARLAS_ERROR',
          error: err?.message ?? 'No se pudo cargar la charla.',
        })
      } finally {
        if (charlaCargaSeqRef.current === seq) {
          setCargandoCharlaId(null)
        }
      }
    },
    [abortarStreamActivo, navigate]
  )

  const ejecutarAccionDescarte = useCallback(
    (accion) => {
      if (!accion) return
      if (accion.tipo === 'recargar') {
        permitirSalidaRef.current = true
        dispatch({ type: 'MARCAR_EXPORTADA' })
        window.location.reload()
        return
      }
      if (accion.tipo === 'cargar' && accion.id) {
        vaciarCharla()
        navigate('/')
        abrirCharlaPorId(accion.id)
        return
      }
      vaciarCharla()
      navigate('/')
    },
    [abrirCharlaPorId, navigate, vaciarCharla]
  )

  const pedirDescarte = useCallback((accion) => {
    descarteAccionRef.current = accion
    setDescarteAccion(accion)
    setDescarteAbierto(true)
  }, [])

  const cancelarDescarte = useCallback(() => {
    descarteAccionRef.current = null
    accionPostExportarRef.current = null
    setDescarteAbierto(false)
    setDescarteAccion(null)
  }, [])

  const confirmarDescarte = useCallback(() => {
    const accion = descarteAccionRef.current ?? descarteAccion
    descarteAccionRef.current = null
    accionPostExportarRef.current = null
    setDescarteAbierto(false)
    setDescarteAccion(null)
    ejecutarAccionDescarte(accion)
  }, [descarteAccion, ejecutarAccionDescarte])

  const abrirExportar = useCallback(() => {
    setExportError('')
    setExportModo('titulo')
    setExportModalAbierto(true)
  }, [])

  const cerrarExportModal = useCallback(() => {
    setExportModalAbierto(false)
    setExportError('')
    const pendiente = accionPostExportarRef.current
    accionPostExportarRef.current = null
    if (pendiente && exportModo === 'confirmacion') {
      ejecutarAccionDescarte(pendiente)
    }
  }, [ejecutarAccionDescarte, exportModo])

  const confirmarExportar = useCallback(
    async (titulo) => {
      if (exportandoRef.current) return false
      const limpio = typeof titulo === 'string' ? titulo.trim() : ''
      if (!limpio) {
        setExportError('Ingresa un título para guardar la charla.')
        return false
      }

      exportandoRef.current = true
      setExportando(true)
      setExportError('')
      try {
        const datos = await exportarCharla({
          id: state.charlaId,
          titulo: limpio,
          messages: state.mensajes,
        })
        dispatch({
          type: 'MARCAR_EXPORTADA',
          id: datos.id ?? state.charlaId,
          titulo: datos.titulo ?? limpio,
        })
        setExportRuta(datos.ruta ?? '')
        setExportModo('confirmacion')
        cargarCharlas()
        return true
      } catch (err) {
        setExportError(err?.message ?? 'No se pudo exportar la charla.')
        return false
      } finally {
        exportandoRef.current = false
        setExportando(false)
      }
    },
    [state.charlaId, state.mensajes, cargarCharlas]
  )

  const exportarDesdeDescarte = useCallback(() => {
    const accion = descarteAccionRef.current ?? descarteAccion
    accionPostExportarRef.current = accion
    descarteAccionRef.current = null
    setDescarteAbierto(false)
    setDescarteAccion(null)
    abrirExportar()
  }, [descarteAccion, abrirExportar])

  const ejecutarNuevaCharla = useCallback(() => {
    if (hayCharlaSinExportar(state)) {
      pedirDescarte({ tipo: 'nueva' })
    } else {
      vaciarCharla()
      navigate('/')
    }
  }, [state, pedirDescarte, vaciarCharla, navigate])

  const seleccionarCharla = useCallback(
    (id) => {
      if (!id) return
      if (id === state.charlaId && !hayCharlaSinExportar(state)) {
        navigate('/')
        return
      }
      if (hayCharlaSinExportar(state)) {
        pedirDescarte({ tipo: 'cargar', id })
      } else {
        navigate('/')
        abrirCharlaPorId(id)
      }
    },
    [state, pedirDescarte, abrirCharlaPorId, navigate]
  )

  const enviarMensaje = useCallback(
    async (texto) => {
      const puedeEnviar =
        state.estadoOllama === 'activo' && state.hayModelos && !state.generando
      if (!puedeEnviar || controladorRef.current || texto.trim() === '') {
        return false
      }

      const controller = new AbortController()
      controladorRef.current = controller

      const peticion = construirPeticionChat(state.modeloActual, [
        ...state.mensajes,
        { role: 'user', content: texto },
      ])

      dispatch({ type: 'ADD_USER_MSG', texto })
      dispatch({ type: 'ADD_ASSISTANT_MSG' })
      dispatch({ type: 'SET_GENERANDO', valor: true })

      await ejecutarStreamChat({
        peticion,
        controller,
        controladorRef,
        dispatch,
      })
      return true
    },
    [state.estadoOllama, state.hayModelos, state.generando, state.modeloActual, state.mensajes]
  )

  const editarYReenviar = useCallback(
    async (indice, nuevoTexto) => {
      if (
        state.generando ||
        controladorRef.current ||
        state.estadoOllama !== 'activo' ||
        !state.hayModelos ||
        nuevoTexto.trim() === ''
      ) {
        return false
      }
      if (
        indice < 0 ||
        indice >= state.mensajes.length ||
        state.mensajes[indice]?.role !== 'user'
      ) {
        return false
      }

      const controller = new AbortController()
      controladorRef.current = controller

      const mensajesRecortados = [
        ...state.mensajes.slice(0, indice),
        { ...state.mensajes[indice], content: nuevoTexto },
      ]
      const peticion = construirPeticionChat(
        state.modeloActual,
        mensajesRecortados
      )

      dispatch({ type: 'EDITAR_MENSAJE_USUARIO', indice, texto: nuevoTexto })
      dispatch({ type: 'ADD_ASSISTANT_MSG' })
      dispatch({ type: 'SET_GENERANDO', valor: true })

      await ejecutarStreamChat({
        peticion,
        controller,
        controladorRef,
        dispatch,
      })
      return true
    },
    [state.generando, state.estadoOllama, state.hayModelos, state.modeloActual, state.mensajes]
  )

  const detenerGeneracion = useCallback(() => {
    controladorRef.current?.abort()
  }, [])

  // Interceptar F5 y Ctrl+R / Cmd+R (RF-11 CA1)
  useEffect(() => {
    const onKeyDown = (evento) => {
      const recarga =
        evento.key === 'F5' ||
        ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === 'r')
      if (!recarga || !tieneSinExportar) return
      evento.preventDefault()
      pedirDescarte({ tipo: 'recargar' })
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
        enviarMensaje,
        editarYReenviar,
        detenerGeneracion,
        abrirExportar,
        exportando,
        exportError,
        ejecutarNuevaCharla,
        reintentarOllama,
        cargarCharlas,
        seleccionarCharla,
        cargandoCharlaId,
        detalleModelo,
        cargandoDetalleModelo,
        errorDetalleModelo,
        toastModelo,
        cerrarToastModelo,
        invalidarCacheDetalles,
      }}
    >
      {children}
      <DiscardModal
        abierto={descarteAbierto}
        accion={descarteAccion}
        exportando={exportando}
        onCancelar={cancelarDescarte}
        onExportar={exportarDesdeDescarte}
        onConfirmar={confirmarDescarte}
      />
      <ExportDialog
        abierto={exportModalAbierto}
        modo={exportModo}
        tituloInicial={state.charlaTitulo}
        ruta={exportRuta}
        error={exportError}
        exportando={exportando}
        onConfirmarTitulo={confirmarExportar}
        onClose={cerrarExportModal}
      />
    </ChatContext.Provider>
  )
}

export function useChat() {
  const ctx = useContext(ChatContext)
  if (!ctx) throw new Error('useChat debe usarse dentro de un ChatProvider')
  return ctx
}
