/**
 * Página principal del chat con avisos de estado de Ollama, lista de mensajes y composer.
 */
// src/pages/ChatPage.jsx
import { useChat } from '../contexts/ChatContext'
import MessageList from '../components/MessageList'
import Composer from '../components/Composer'

export default function ChatPage() {
  const { state, reintentarOllama } = useChat()

  return (
    <>
      {state.estadoOllama === 'inactivo' && (
        <div className="aviso aviso-error aviso-fila">
          <p>Ollama no responde. Inícialo y vuelve a intentar.</p>
          <button
            type="button"
            className="btn-reintentar"
            onClick={reintentarOllama}
          >
            Reintentar
          </button>
        </div>
      )}

      {state.estadoOllama === 'activo' && !state.hayModelos && (
        <div className="aviso">
          <p>No hay modelos instalados. Ejecuta ollama pull &lt;modelo&gt;</p>
        </div>
      )}

      <MessageList />
      <Composer />
    </>
  )
}
