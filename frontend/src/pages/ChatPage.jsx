/**
 * Página principal del chat con avisos de estado de Ollama, toast técnico de modelo, mensajes y composer.
 */
import { useChat } from '../contexts/ChatContext'
import DecryptedText from '../components/DecryptedText'
import ModelToast from '../components/ModelToast'
import MessageList from '../components/MessageList'
import Composer from '../components/Composer'

export default function ChatPage() {
  const { state, reintentarOllama } = useChat()

  return (
    <div className="chat-vista">
      {state.estadoOllama === 'inactivo' && (
        <div className="aviso aviso-error aviso-fila" role="alert">
          <div className="aviso-contenido">
            <DecryptedText
              text="CONEXIÓN INTERRUMPIDA"
              animateOn="mount"
              className="aviso-kicker"
            />
            <p>
              Ollama no responde. Inícialo y vuelve a intentar.
              {state.ollamaDetalle ? ` (${state.ollamaDetalle})` : ''}
            </p>
          </div>
          <button
            type="button"
            className="btn-reintentar"
            onClick={reintentarOllama}
          >
            <i className="ph-duotone ph-arrow-clockwise" aria-hidden="true" />{' '}
            Reintentar
          </button>
        </div>
      )}

      {state.estadoOllama === 'activo' && !state.hayModelos && (
        <div className="aviso aviso-advertencia" role="status">
          <span className="aviso-kicker">SIN MODELOS</span>
          <p>
            No hay modelos instalados. Ejecuta{' '}
            <code>ollama pull &lt;modelo&gt;</code>
          </p>
        </div>
      )}

      <ModelToast />
      <MessageList />
      <Composer />
    </div>
  )
}
