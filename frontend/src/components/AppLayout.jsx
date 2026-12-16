/**
 * Layout compartido para las rutas de la aplicación con barra lateral y cabecera superior.
 */
// src/components/AppLayout.jsx
import { Outlet, useLocation } from 'react-router'
import { useChat } from '../contexts/ChatContext'
import Sidebar from './Sidebar'
import ModelSelector from './ModelSelector'
import ExportButton from './ExportButton'

export default function AppLayout() {
  const { state, ejecutarNuevaCharla } = useChat()
  const location = useLocation()
  const esChat = location.pathname === '/'

  return (
    <div className="app">
      <Sidebar
        estadoOllama={state.estadoOllama}
        ollamaUrl={state.ollamaUrl}
        onNuevaCharla={ejecutarNuevaCharla}
      />
      <main className="panel">
        <header
          className={`barra-superior${esChat ? '' : ' barra-superior-solo-exportar'}`}
        >
          {esChat && <ModelSelector />}
          <ExportButton />
        </header>
        <Outlet />
      </main>
    </div>
  )
}
