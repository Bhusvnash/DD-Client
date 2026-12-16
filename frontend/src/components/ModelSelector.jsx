/**
 * Componente selector de modelos de Ollama que permite elegir el modelo activo para la conversación.
 */
// src/components/ModelSelector.jsx
import { useChat } from '../contexts/ChatContext'

export default function ModelSelector() {
  const { state, dispatch } = useChat()
  const { modelos, modeloActual, generando, estadoOllama, hayModelos } = state

  return (
    <label className="selector-wrap">
      <span className="visually-hidden">Modelo</span>
      <select
        className="selector-modelo"
        disabled={generando || estadoOllama !== 'activo' || !hayModelos}
        value={modeloActual}
        onChange={(e) =>
          dispatch({ type: 'SET_MODELO', modelo: e.target.value })
        }
      >
        {modelos.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
    </label>
  )
}
