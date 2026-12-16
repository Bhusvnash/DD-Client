/**
 * Componente que muestra el indicador de estado de la conexión con Ollama en el pie de la barra lateral.
 */
// src/components/OllamaStatus.jsx

const TEXTOS = {
  activo: 'Ollama conectado',
  cargando: 'Comprobando Ollama...',
  inactivo: 'Ollama no responde',
}

export default function OllamaStatus({ estado, url, oculta }) {
  const claseEstado =
    estado === 'inactivo'
      ? ' inactivo'
      : estado === 'cargando'
        ? ' cargando'
        : ''
  const host = url
    ? url.replace(/^https?:\/\//i, '').replace(/\/+$/, '')
    : '127.0.0.1:11434'

  return (
    <div className={`estado-ollama${claseEstado}`} id="estado-ollama">
      <span className="punto" id="punto-ollama" aria-hidden="true" />
      {!oculta && (
        <div>
          <div id="texto-ollama">{TEXTOS[estado] ?? TEXTOS.inactivo}</div>
          <div className="host" id="host-ollama">
            {host}
          </div>
        </div>
      )}
    </div>
  )
}
