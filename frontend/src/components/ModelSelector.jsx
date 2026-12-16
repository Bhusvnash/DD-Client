/**
 * Selector del modelo activo de Ollama para la conversación en curso.
 */
import { useChat } from '../contexts/ChatContext'

export default function ModelSelector() {
  const { state, dispatch } = useChat()
  const { modelos, modeloActual, generando, estadoOllama, hayModelos } = state

  return (
    <label className="selector-wrap">
      <span className="visually-hidden">Modelo activo</span>
      <select
        className="selector-modelo"
        disabled={generando || estadoOllama !== 'activo' || !hayModelos}
        value={modeloActual}
        onChange={(e) =>
          dispatch({ type: 'SET_MODELO', modelo: e.target.value })
        }
      >
        {!hayModelos ? (
          <option value="">Sin modelos</option>
        ) : (
          modelos.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))
        )}
      </select>
    </label>
  )
}
