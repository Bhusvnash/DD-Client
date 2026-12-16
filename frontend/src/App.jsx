/**
 * Componente raíz de la aplicación con las 3 páginas principales (Chat, Configuración y Rendimiento y modelos).
 */
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { ChatProvider } from './contexts/ChatContext'
import AppLayout from './components/AppLayout'
import ChatPage from './pages/ChatPage'
import ConfigPage from './pages/ConfigPage'
import PerformancePage from './pages/PerformancePage'

export default function App() {
  return (
    <BrowserRouter>
      <ChatProvider>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<ChatPage />} />
            <Route path="/configuracion" element={<ConfigPage />} />
            <Route path="/rendimiento" element={<PerformancePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </ChatProvider>
    </BrowserRouter>
  )
}
