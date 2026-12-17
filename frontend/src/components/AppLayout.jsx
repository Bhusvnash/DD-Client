/**
 * Layout Bento compartido: fondo reactivo tsParticles, barra lateral y página activa (<Outlet />).
 */
import { Suspense, lazy, useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import { useChat } from '../contexts/ChatContext'
import Sidebar from './Sidebar'
import ModelSelector from './ModelSelector'
import ExportButton from './ExportButton'

const EmptyParticles = lazy(() => import('./EmptyParticles'))

function prefiereMovimientoReducido() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export default function AppLayout() {
  const { state, ejecutarNuevaCharla } = useChat()
  const location = useLocation()
  const [movimientoReducido] = useState(prefiereMovimientoReducido)

  const esChat = location.pathname === '/'

  return (
    <div className="app">
      {!movimientoReducido && (
        <Suspense fallback={null}>
          <EmptyParticles />
        </Suspense>
      )}

      <Sidebar
        estadoOllama={state.estadoOllama}
        ollamaUrl={state.ollamaUrl}
        onNuevaCharla={ejecutarNuevaCharla}
      />

      <main className="panel">
        {esChat && (
          <header className="barra-superior">
            <div className="barra-superior-izq">
              <ModelSelector />
              {state.charlaTitulo && (
                <span className="chip-charla-activa" title={state.charlaTitulo}>
                  <i className="ph-duotone ph-notebook" aria-hidden="true" />
                  <span>{state.charlaTitulo}</span>
                </span>
              )}
            </div>
            <ExportButton />
          </header>
        )}

        <div className="escenario-pagina">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
