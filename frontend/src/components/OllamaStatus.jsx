/**
 * Indicador de estado de conexión con Ollama mostrando la URL real configurada.
 */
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
    : 'Sin URL configurada'

  return (
    <div
      className={`estado-ollama${claseEstado}`}
      id="estado-ollama"
      title={`${TEXTOS[estado] ?? TEXTOS.inactivo} (${host})`}
    >
      <span className="punto" id="punto-ollama" aria-hidden="true" />
      {!oculta && (
        <div className="estado-ollama-info">
          <div id="texto-ollama">{TEXTOS[estado] ?? TEXTOS.inactivo}</div>
          <div className="host" id="host-ollama">
            {host}
          </div>
        </div>
      )}
    </div>
  )
}
