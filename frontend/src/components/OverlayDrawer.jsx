/**
 * Contenedor modal/drawer superpuesto sobre el chat para Configuración y Rendimiento.
 */
import { useEffect } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router'

export default function OverlayDrawer({ children }) {
  const navigate = useNavigate()
  const location = useLocation()

  const esRendimiento = location.pathname === '/rendimiento'
  const tituloAria = esRendimiento
    ? 'Rendimiento y modelos'
    : 'Configuración de Ollama'

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        navigate('/')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [navigate])

  return (
    <div
      className="drawer-fondo"
      role="dialog"
      aria-modal="true"
      aria-label={tituloAria}
      onClick={(e) => {
        if (e.target === e.currentTarget) navigate('/')
      }}
    >
      <section className="drawer-panel">
        <header className="drawer-cabecera">
          <nav className="drawer-tabs" aria-label="Paneles de administración">
            <NavLink
              to="/configuracion"
              className={({ isActive }) =>
                `drawer-tab${isActive ? ' activo' : ''}`
              }
            >
              <i className="ph-duotone ph-sliders-horizontal" aria-hidden="true" />
              <span>Configuración</span>
            </NavLink>
            <NavLink
              to="/rendimiento"
              className={({ isActive }) =>
                `drawer-tab${isActive ? ' activo' : ''}`
              }
            >
              <i className="ph-duotone ph-cpu" aria-hidden="true" />
              <span>Rendimiento y modelos</span>
            </NavLink>
          </nav>

          <button
            type="button"
            className="btn-cerrar-drawer"
            aria-label="Cerrar panel y volver al chat"
            onClick={() => navigate('/')}
          >
            <span>Esc</span>
            <i className="ph-duotone ph-x" aria-hidden="true" />
          </button>
        </header>

        <div className="drawer-cuerpo">{children}</div>
      </section>
    </div>
  )
}
