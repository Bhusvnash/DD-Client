/**
 * Página principal del chat que integra la barra lateral, selector de modelo, botón de exportar, lista de mensajes y composer.
 */
// src/pages/ChatPage.jsx
import { useEffect } from 'react'
import { useChat } from '../contexts/ChatContext'
import { obtenerEstado, obtenerModelos } from '../services/api'
import { leerAjustesStorage } from '../services/settings'
import Sidebar from '../components/Sidebar'
import ModelSelector from '../components/ModelSelector'
import MessageList from '../components/MessageList'
import Composer from '../components/Composer'
import ExportButton from '../components/ExportModal'

export default function ChatPage() {
  const { state, dispatch, ejecutarNuevaCharla } = useChat()
  const ajustes = leerAjustesStorage()

  useEffect(() => {
    const cargar = async () => {
      try {
        const datos = await obtenerEstado()
        const activo = datos.ollama === 'activo' || datos.ollama === 'iniciado'
        dispatch({ type: 'SET_OLLAMA', activo })
        if (!activo) return

        const modelos = await obtenerModelos()
        const nombres = modelos
          .map((m) => m?.name || m?.model || '')
          .filter(Boolean)
        dispatch({ type: 'SET_MODELOS', modelos: nombres, preferido: '' })
      } catch {
        dispatch({ type: 'SET_OLLAMA', activo: false })
      }
    }
    cargar()
  }, [dispatch])

  return (
    <div className="app">
      <Sidebar
        ollamaActivo={state.ollamaActivo}
        onNuevaCharla={ejecutarNuevaCharla}
      />
      <main className="panel">
        <header className="barra-superior">
          <ModelSelector />
          <ExportButton />
        </header>

        {!state.ollamaActivo && (
          <div className="aviso aviso-error">
            <p>Ollama no responde. Inícialo y vuelve a intentar.</p>
          </div>
        )}

        <MessageList />
        <Composer
          ajustes={ajustes}
        />
      </main>
    </div>
  )
}
