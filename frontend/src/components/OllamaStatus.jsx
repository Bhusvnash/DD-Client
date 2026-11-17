/**
 * Componente que muestra el indicador de estado de la conexión con Ollama en el pie de la barra lateral.
 */
// src/components/OllamaStatus.jsx

export default function OllamaStatus({ activo, oculta }) {
  return (
    <div
      className={`estado-ollama${activo ? '' : ' inactivo'}`}
      id="estado-ollama"
    >
      <span className="punto" id="punto-ollama" aria-hidden="true" />
      {!oculta && (
        <div>
          <div id="texto-ollama">
            {activo ? 'Ollama conectado' : 'Ollama no responde'}
          </div>
          <div className="host" id="host-ollama">
            127.0.0.1:11434
          </div>
        </div>
      )}
    </div>
  )
}
