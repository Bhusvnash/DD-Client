/**
 * Panel de rendimiento y modelos: recursos del equipo (CPU/RAM), modelos cargados en memoria con botón Detener
 * y ficha técnica del modelo activo.
 */
import { useCallback, useEffect, useState } from 'react'
import { useChat } from '../contexts/ChatContext'
import { detenerModelo, obtenerPs, obtenerRecursos } from '../services/api'
import { formatearExpira, formatearTamano } from '../utils/format'
import DecryptedText from '../components/DecryptedText'

function claseMedidor(porcentaje) {
  if (typeof porcentaje !== 'number') return ''
  if (porcentaje >= 88) return ' critico'
  if (porcentaje >= 70) return ' alerta'
  return ''
}

export default function PerformancePage() {
  const {
    state,
    detalleModelo,
    cargandoDetalleModelo,
    errorDetalleModelo,
  } = useChat()

  const [recursos, setRecursos] = useState(null)
  const [errorRecursos, setErrorRecursos] = useState('')
  const [modelosPs, setModelosPs] = useState([])
  const [errorPs, setErrorPs] = useState('')
  const [cargando, setCargando] = useState(true)
  const [deteniendoModelo, setDeteniendoModelo] = useState('')
  const [errorDetener, setErrorDetener] = useState('')

  const cargarTodo = useCallback(async () => {
    setCargando(true)
    setErrorDetener('')
    const [resRec, resPs] = await Promise.allSettled([
      obtenerRecursos(),
      obtenerPs(),
    ])

    if (resRec.status === 'fulfilled') {
      setRecursos(resRec.value)
      setErrorRecursos('')
    } else {
      setRecursos(null)
      setErrorRecursos(
        resRec.reason?.message ?? 'No se pudieron leer los recursos del equipo.'
      )
    }

    if (resPs.status === 'fulfilled') {
      setModelosPs(resPs.value)
      setErrorPs('')
    } else {
      setModelosPs([])
      setErrorPs(
        resPs.reason?.message ?? 'No se pudieron leer los modelos en memoria.'
      )
    }

    setCargando(false)
  }, [])

  useEffect(() => {
    let cancelado = false
    async function cargarInicial() {
      const [resRec, resPs] = await Promise.allSettled([
        obtenerRecursos(),
        obtenerPs(),
      ])
      if (cancelado) return

      if (resRec.status === 'fulfilled') {
        setRecursos(resRec.value)
        setErrorRecursos('')
      } else {
        setRecursos(null)
        setErrorRecursos(
          resRec.reason?.message ??
            'No se pudieron leer los recursos del equipo.'
        )
      }

      if (resPs.status === 'fulfilled') {
        setModelosPs(resPs.value)
        setErrorPs('')
      } else {
        setModelosPs([])
        setErrorPs(
          resPs.reason?.message ?? 'No se pudieron leer los modelos en memoria.'
        )
      }

      setCargando(false)
    }

    cargarInicial()
    return () => {
      cancelado = true
    }
  }, [])

  async function manejarDetenerModelo(nombre) {
    if (!nombre || deteniendoModelo) return
    setDeteniendoModelo(nombre)
    setErrorDetener('')
    try {
      await detenerModelo(nombre)
      await cargarTodo()
    } catch (err) {
      setErrorDetener(
        err?.message ?? `No se pudo detener el modelo ${nombre}.`
      )
    } finally {
      setDeteniendoModelo('')
    }
  }

  const cpuPct =
    typeof recursos?.cpuPorcentaje === 'number'
      ? Math.max(0, Math.min(100, recursos.cpuPorcentaje))
      : null
  const ramPct =
    typeof recursos?.ramPorcentaje === 'number'
      ? Math.max(0, Math.min(100, recursos.ramPorcentaje))
      : null

  return (
    <div className="contenido pagina-contenido bento-grid">
      <div className="cabecera-seccion">
        <div>
          <DecryptedText
            text="RENDIMIENTO Y MODELOS"
            animateOn="mount"
            className="seccion-kicker"
          />
          <h1 className="titulo-pagina">Recursos del equipo e inspección</h1>
          <p className="subtitulo">
            Monitor de CPU/RAM, modelos cargados en memoria y ficha del modelo
            activo.
          </p>
        </div>

        <button
          type="button"
          className="btn-bento btn-bento-primario"
          disabled={cargando || Boolean(deteniendoModelo)}
          onClick={cargarTodo}
        >
          <i
            className={`bi bi-arrow-clockwise${cargando ? ' girando' : ''}`}
            aria-hidden="true"
          />{' '}
          {cargando ? 'Actualizando...' : 'Actualizar'}
        </button>
      </div>

      {/* Bloque 1: Recursos del equipo */}
      <section className="tarjeta">
        <div className="tarjeta-cabecera">
          <h2 className="tarjeta-titulo">Recursos del equipo</h2>
        </div>

        {errorRecursos ? (
          <p className="error-ps">{errorRecursos}</p>
        ) : !recursos ? (
          <p className="vacio-ps">Midiendo uso de CPU y RAM...</p>
        ) : (
          <div className="recursos-grid">
            <div className="recurso-celda">
              <div className="recurso-top">
                <span className="etiqueta">CPU</span>
                <strong className="valor-mono">
                  {cpuPct !== null ? `${cpuPct.toFixed(1)} %` : '—'}
                </strong>
              </div>
              <div className="barra-progreso" aria-hidden="true">
                <div
                  className={`barra-relleno${claseMedidor(cpuPct)}`}
                  style={{ width: `${cpuPct ?? 0}%` }}
                />
              </div>
            </div>

            <div className="recurso-celda">
              <div className="recurso-top">
                <span className="etiqueta">RAM</span>
                <strong className="valor-mono">
                  {ramPct !== null ? `${ramPct.toFixed(1)} %` : '—'}
                </strong>
              </div>
              <div className="barra-progreso" aria-hidden="true">
                <div
                  className={`barra-relleno${claseMedidor(ramPct)}`}
                  style={{ width: `${ramPct ?? 0}%` }}
                />
              </div>
              <p className="pista valor-mono">
                {formatearTamano(recursos.ramUsadaBytes)} /{' '}
                {formatearTamano(recursos.ramTotalBytes)}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Bloque 2: Modelos en memoria */}
      <section className="tarjeta">
        <div className="tarjeta-cabecera">
          <h2 className="tarjeta-titulo">Modelos en memoria</h2>
        </div>

        {errorDetener && <p className="error-campo">{errorDetener}</p>}
        {errorPs && <p className="error-ps">{errorPs}</p>}
        {!errorPs && !cargando && modelosPs.length === 0 && (
          <p className="vacio-ps">No hay modelos cargados en memoria.</p>
        )}

        {!errorPs && modelosPs.length > 0 && (
          <div className="table-responsive">
            <table className="tabla-ps">
              <thead>
                <tr>
                  <th>Modelo</th>
                  <th>Tamaño</th>
                  <th>VRAM</th>
                  <th>Contexto</th>
                  <th>Expira</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {modelosPs.map((m, i) => {
                  const nombre = m.name ?? m.model ?? ''
                  const deteniendo = deteniendoModelo === nombre
                  return (
                    <tr key={nombre || i}>
                      <td className="valor-mono">{nombre || '—'}</td>
                      <td className="valor-mono">{formatearTamano(m.size)}</td>
                      <td className="valor-mono">
                        {formatearTamano(m.size_vram)}
                      </td>
                      <td className="valor-mono">{m.context_length ?? '—'}</td>
                      <td className="valor-mono">
                        {formatearExpira(m.expires_at)}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn-bento btn-bento-peligro"
                          disabled={!nombre || Boolean(deteniendoModelo)}
                          onClick={() => manejarDetenerModelo(nombre)}
                        >
                          {deteniendo ? 'Deteniendo...' : 'Detener'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Bloque 3: Ficha técnica del modelo activo */}
      <section className="tarjeta">
        <div className="tarjeta-cabecera">
          <h2 className="tarjeta-titulo">Ficha técnica del modelo activo</h2>
          {state.modeloActual && (
            <span className="badge-modelo-activo">{state.modeloActual}</span>
          )}
        </div>

        {!state.modeloActual ? (
          <p className="vacio-ps">No hay ningún modelo seleccionado.</p>
        ) : cargandoDetalleModelo ? (
          <p className="vacio-ps">Consultando detalles del modelo...</p>
        ) : errorDetalleModelo ? (
          <p className="error-ps">{errorDetalleModelo}</p>
        ) : !detalleModelo ? (
          <p className="vacio-ps">Sin detalles disponibles.</p>
        ) : (
          <>
            <dl className="ficha-grid">
              <div className="ficha-dato">
                <dt>Nombre</dt>
                <dd className="valor-mono">{detalleModelo.nombre || '—'}</dd>
              </div>
              <div className="ficha-dato">
                <dt>Familia</dt>
                <dd className="valor-mono">{detalleModelo.familia || '—'}</dd>
              </div>
              <div className="ficha-dato">
                <dt>Parámetros</dt>
                <dd className="valor-mono">
                  {detalleModelo.tamanoParametros || '—'}
                </dd>
              </div>
              <div className="ficha-dato">
                <dt>Cuantización</dt>
                <dd className="valor-mono">
                  {detalleModelo.cuantizacion || '—'}
                </dd>
              </div>
              <div className="ficha-dato">
                <dt>Formato</dt>
                <dd className="valor-mono">{detalleModelo.formato || '—'}</dd>
              </div>
              <div className="ficha-dato">
                <dt>Longitud de contexto</dt>
                <dd className="valor-mono">
                  {typeof detalleModelo.contextLength === 'number'
                    ? detalleModelo.contextLength.toLocaleString('es')
                    : '—'}
                </dd>
              </div>
              <div className="ficha-dato">
                <dt>Familias</dt>
                <dd className="valor-mono">
                  {Array.isArray(detalleModelo.familias) &&
                  detalleModelo.familias.length > 0
                    ? detalleModelo.familias.join(', ')
                    : '—'}
                </dd>
              </div>
              <div className="ficha-dato">
                <dt>Capacidades</dt>
                <dd>
                  {Array.isArray(detalleModelo.capabilities) &&
                  detalleModelo.capabilities.length > 0 ? (
                    <div className="caps-lista">
                      {detalleModelo.capabilities.map((cap) => (
                        <span key={cap} className="cap-tag">
                          {cap}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="valor-mono">—</span>
                  )}
                </dd>
              </div>
            </dl>

            {detalleModelo.parametros && (
              <div className="ficha-parametros">
                <span className="etiqueta">Parámetros del modelfile</span>
                <pre className="bloque-parametros">
                  {detalleModelo.parametros}
                </pre>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
