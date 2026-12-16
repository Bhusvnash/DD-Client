/**
 * Barra lateral (Sidebar) con navegación de 3 secciones, historial de charlas (solo en vista Chat) y estado de Ollama.
 */
import { useState } from 'react'
import { NavLink, useLocation } from 'react-router'
import { useChat } from '../contexts/ChatContext'
import { formatearFechaCorta } from '../utils/format'
import DecryptedText from './DecryptedText'
import OllamaStatus from './OllamaStatus'

export default function Sidebar({ estadoOllama, ollamaUrl, onNuevaCharla }) {
  const {
    state,
    cargarCharlas,
    seleccionarCharla,
    cargandoCharlaId,
  } = useChat()

  const location = useLocation()
  const esChat = location.pathname === '/'

  const [oculta, setOculta] = useState(
    () => sessionStorage.getItem('ollamaClient.barra') === 'oculta'
  )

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
        {!oculta && (
          <DecryptedText
            text="OLLAMA CLIENT"
            animateOn="hover"
            className="marca-nombre"
          />
        )}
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

      <button
        type="button"
        className="btn-nueva"
        onClick={onNuevaCharla}
        title="Nueva charla"
      >
        <i className="bi bi-plus-lg" aria-hidden="true" />
        {!oculta && <span>Nueva charla</span>}
      </button>

      <nav className="menu" aria-label="Navegación principal">
        <NavLink
          to="/"
          end
          className={({ isActive }) => `nav-item${isActive ? ' activo' : ''}`}
          title="Chat"
        >
          <i className="bi bi-chat-square-text" aria-hidden="true" />
          {!oculta && <span>Chat</span>}
        </NavLink>

        <NavLink
          to="/configuracion"
          className={({ isActive }) => `nav-item${isActive ? ' activo' : ''}`}
          title="Configuración"
        >
          <i className="bi bi-sliders" aria-hidden="true" />
          {!oculta && <span>Configuración</span>}
        </NavLink>

        <NavLink
          to="/rendimiento"
          className={({ isActive }) => `nav-item${isActive ? ' activo' : ''}`}
          title="Rendimiento y modelos"
        >
          <i className="bi bi-cpu" aria-hidden="true" />
          {!oculta && <span>Rendimiento y modelos</span>}
        </NavLink>
      </nav>

      {!oculta && esChat && (
        <section className="charlas-panel" aria-label="Charlas guardadas">
          <div className="charlas-cabecera">
            <span className="seccion-kicker">CHARLAS</span>
            <button
              type="button"
              className="btn-icono-suave"
              aria-label="Actualizar lista de charlas"
              disabled={state.cargandoCharlas}
              onClick={cargarCharlas}
            >
              <i
                className={`bi bi-arrow-clockwise${state.cargandoCharlas ? ' girando' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>

          {state.errorCharlas && (
            <p className="charlas-estado charlas-error">
              {state.errorCharlas}
            </p>
          )}

          {!state.errorCharlas &&
            !state.cargandoCharlas &&
            state.charlas.length === 0 && (
              <p className="charlas-estado">Sin charlas exportadas.</p>
            )}

          <ul className="charlas-lista">
            {state.charlas.map((c) => {
              const activa = state.charlaId === c.id
              const cargando = cargandoCharlaId === c.id
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    className={`charla-item${activa ? ' activa' : ''}`}
                    title={c.titulo || c.archivo}
                    disabled={cargando || state.generando}
                    onClick={() => seleccionarCharla(c.id)}
                  >
                    <span className="charla-titulo">
                      {c.titulo || c.id}
                    </span>
                    <span className="charla-fecha">
                      {cargando
                        ? 'Cargando...'
                        : formatearFechaCorta(c.fechaModificacion) || c.id}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <div className="pie-barra">
        <OllamaStatus estado={estadoOllama} url={ollamaUrl} oculta={oculta} />
      </div>
    </aside>
  )
}
