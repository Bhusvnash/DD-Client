/**
 * Componente de barra lateral (Sidebar) con navegación, botón de nueva charla y estado de Ollama.
 */
// src/components/Sidebar.jsx
import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import OllamaStatus from './OllamaStatus'

export default function Sidebar({ ollamaActivo, onNuevaCharla }) {
  const [oculta, setOculta] = useState(
    () => sessionStorage.getItem('ollamaClient.barra') === 'oculta'
  )
  const location = useLocation()

  function toggle() {
    const nuevo = !oculta
    sessionStorage.setItem('ollamaClient.barra', nuevo ? 'oculta' : 'abierta')
    setOculta(nuevo)
  }

  return (
    <aside className={`barra${oculta ? ' oculta' : ''}`} id="barra">
      <div className="marca">
        <span className="marca-icono" aria-hidden="true">
          &gt;_
        </span>
        {!oculta && <span className="marca-nombre">Ollama Client</span>}
        <button
          type="button"
          className="btn-barra"
          aria-expanded={!oculta}
          aria-label={oculta ? 'Mostrar barra' : 'Ocultar barra'}
          onClick={toggle}
        >
          <i
            className={`bi bi-chevron-${oculta ? 'right' : 'left'}`}
            aria-hidden="true"
          />
        </button>
      </div>

      <button type="button" className="btn-nueva" onClick={onNuevaCharla}>
        {!oculta && <span>+ Nueva charla</span>}
      </button>

      <nav className="menu" aria-label="Principal">
        <Link
          to="/"
          className={`nav-item${location.pathname === '/' ? ' activo' : ''}`}
          aria-current={location.pathname === '/' ? 'page' : undefined}
        >
          <i className="bi bi-chat-dots" aria-hidden="true" />
          {!oculta && <span>Chat</span>}
        </Link>
      </nav>

      <div className="contenedor-charlas" aria-hidden="true">
        <div className="charlas-url" />
        <div className="charlas-url" />
        <div className="charlas-url" />
      </div>

      <div className="pie-barra">
        <Link
          to="/configuracion"
          className={`nav-item${location.pathname === '/configuracion' ? ' activo' : ''}`}
          aria-current={
            location.pathname === '/configuracion' ? 'page' : undefined
          }
        >
          <i className="bi bi-gear" aria-hidden="true" />
          {!oculta && <span>Configuración</span>}
        </Link>
        <OllamaStatus activo={ollamaActivo} oculta={oculta} />
      </div>
    </aside>
  )
}
