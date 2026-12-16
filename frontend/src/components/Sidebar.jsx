/**
 * Barra lateral (Sidebar): por defecto solo iconos; se expande como overlay al acercar el mouse,
 * al enfocar con teclado o al fijarla tocando el icono de marca (táctil). Navegación de 3 secciones,
 * historial de charlas (solo en vista Chat) y estado de Ollama.
 */
import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { NavLink, useLocation } from 'react-router'
import { useChat } from '../contexts/ChatContext'
import { formatearFechaCorta } from '../utils/format'
import DecryptedText from './DecryptedText'
import OllamaStatus from './OllamaStatus'

const ANCHO_CERRADA = 68
const ANCHO_ABIERTA = 268
const RESORTE = { type: 'spring', bounce: 0, duration: 0.35 }
const SIN_MOVIMIENTO = { duration: 0 }

export default function Sidebar({ estadoOllama, ollamaUrl, onNuevaCharla }) {
  const {
    state,
    cargarCharlas,
    seleccionarCharla,
    cargandoCharlaId,
  } = useChat()

  const location = useLocation()
  const esChat = location.pathname === '/'
  const reducirMovimiento = useReducedMotion()

  const refBarra = useRef(null)
  const [hover, setHover] = useState(false)
  const [foco, setFoco] = useState(false)
  const [fijada, setFijada] = useState(false)
  const expandida = hover || foco || fijada

  // Fijada (táctil o clic): se suelta al tocar fuera o con Escape.
  useEffect(() => {
    if (!fijada) return
    const cerrarFuera = (e) => {
      if (!refBarra.current?.contains(e.target)) setFijada(false)
    }
    const cerrarConEsc = (e) => {
      if (e.key === 'Escape') setFijada(false)
    }
    document.addEventListener('pointerdown', cerrarFuera)
    document.addEventListener('keydown', cerrarConEsc)
    return () => {
      document.removeEventListener('pointerdown', cerrarFuera)
      document.removeEventListener('keydown', cerrarConEsc)
    }
  }, [fijada])

  return (
    <motion.aside
      ref={refBarra}
      className={`barra${expandida ? ' expandida' : ''}`}
      id="barra"
      initial={false}
      animate={{ width: expandida ? ANCHO_ABIERTA : ANCHO_CERRADA }}
      transition={reducirMovimiento ? SIN_MOVIMIENTO : RESORTE}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') setHover(true)
      }}
      onPointerLeave={() => setHover(false)}
      onFocus={(e) => {
        if (e.target.matches(':focus-visible')) setFoco(true)
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFoco(false)
      }}
    >
      <div className="marca">
        <button
          type="button"
          className="marca-icono"
          aria-expanded={expandida}
          aria-controls="barra"
          aria-label={fijada ? 'Soltar barra lateral' : 'Fijar barra lateral abierta'}
          onClick={() => setFijada((v) => !v)}
        >
          &gt;_
        </button>
        <DecryptedText
          text="OLLAMA CLIENT"
          animateOn="hover"
          className="marca-nombre barra-texto"
        />
      </div>

      <button
        type="button"
        className="btn-nueva"
        onClick={onNuevaCharla}
        title="Nueva charla"
      >
        <i className="ph-duotone ph-plus" aria-hidden="true" />
        <span className="barra-texto">Nueva charla</span>
      </button>

      <nav className="menu" aria-label="Navegación principal">
        <NavLink
          to="/"
          end
          className={({ isActive }) => `nav-item${isActive ? ' activo' : ''}`}
          title="Chat"
        >
          <i className="ph-duotone ph-chat-text" aria-hidden="true" />
          <span className="barra-texto">Chat</span>
        </NavLink>

        <NavLink
          to="/configuracion"
          className={({ isActive }) => `nav-item${isActive ? ' activo' : ''}`}
          title="Configuración"
        >
          <i className="ph-duotone ph-sliders-horizontal" aria-hidden="true" />
          <span className="barra-texto">Configuración</span>
        </NavLink>

        <NavLink
          to="/rendimiento"
          className={({ isActive }) => `nav-item${isActive ? ' activo' : ''}`}
          title="Rendimiento y modelos"
        >
          <i className="ph-duotone ph-cpu" aria-hidden="true" />
          <span className="barra-texto">Rendimiento y modelos</span>
        </NavLink>
      </nav>

      {esChat && (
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
                className={`ph-duotone ph-arrow-clockwise${state.cargandoCharlas ? ' girando' : ''}`}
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
        <OllamaStatus estado={estadoOllama} url={ollamaUrl} oculta={false} />
      </div>
    </motion.aside>
  )
}
