/**
 * Componente raíz de la aplicación con la configuración de rutas (React Router) y proveedor global ChatProvider.
 */
// src/App.jsx
import { BrowserRouter, Routes, Route } from 'react-router'
import { ChatProvider } from './contexts/ChatContext'
import AppLayout from './components/AppLayout'
import ChatPage from './pages/ChatPage'
import ConfigPage from './pages/ConfigPage'

export default function App() {
  return (
    <BrowserRouter>
      <ChatProvider>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<ChatPage />} />
            <Route path="/configuracion" element={<ConfigPage />} />
          </Route>
        </Routes>
      </ChatProvider>
    </BrowserRouter>
  )
}
