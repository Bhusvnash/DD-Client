/**
 * Panel de rendimiento y modelos: recursos del equipo (CPU/RAM), tabla de todos los modelos instalados
 * (activos en memoria primero, con botón Detener solo en los activos) y ficha técnica del modelo activo.
 */
import { useCallback, useEffect, useState } from 'react'
import { MotionConfig, motion } from 'motion/react'
import { useChat } from '../contexts/ChatContext'
import {
  detenerModelo,
  obtenerEstadoModelos,
  obtenerRecursos,
} from '../services/api'
import { formatearExpira, formatearTamano } from '../utils/format'
import DecryptedText from '../components/DecryptedText'

const RESORTE_FILA = { type: 'spring', bounce: 0, duration: 0.4 }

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
  const [modelosEstado, setModelosEstado] = useState([])
  const [errorPs, setErrorPs] = useState('')
  const [cargando, setCargando] = useState(true)
  const [deteniendoModelo, setDeteniendoModelo] = useState('')
  const [errorDetener, setErrorDetener] = useState('')

  const cargarTodo = useCallback(async () => {
    setCargando(true)
    setErrorDetener('')
    const [resRec, resPs] = await Promise.allSettled([
      obtenerRecursos(),
      obtenerEstadoModelos(),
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
      setModelosEstado(resPs.value)
      setErrorPs('')
    } else {
      setModelosEstado([])
      setErrorPs(
        resPs.reason?.message ?? 'No se pudieron leer los modelos.'
      )
    }

    setCargando(false)
  }, [])

  useEffect(() => {
    let cancelado = false
    async function cargarInicial() {
      const [resRec, resPs] = await Promise.allSettled([
        obtenerRecursos(),
        obtenerEstadoModelos(),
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
        setModelosEstado(resPs.value)
        setErrorPs('')
      } else {
        setModelosEstado([])
        setErrorPs(
          resPs.reason?.message ?? 'No se pudieron leer los modelos.'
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

  const totalActivos = modelosEstado.filter((m) => m.activo).length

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
            Monitor de CPU/RAM, estado de los modelos instalados y ficha del
            modelo activo.
          </p>
        </div>

        <button
          type="button"
          className="btn-bento btn-bento-primario"
          disabled={cargando || Boolean(deteniendoModelo)}
          onClick={cargarTodo}
        >
          <i
            className={`ph-duotone ph-arrow-clockwise${cargando ? ' girando' : ''}`}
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

      {/* Bloque 2: Modelos (activos primero) */}
      <section className="tarjeta">
        <div className="tarjeta-cabecera">
          <h2 className="tarjeta-titulo">Modelos</h2>
          {modelosEstado.length > 0 && (
            <span className="resumen-modelos valor-mono">
              {totalActivos} en memoria · {modelosEstado.length} instalados
            </span>
          )}
        </div>

        {errorDetener && <p className="error-campo">{errorDetener}</p>}
        {errorPs && <p className="error-ps">{errorPs}</p>}
        {!errorPs && !cargando && modelosEstado.length === 0 && (
          <p className="vacio-ps">No hay modelos instalados.</p>
        )}

        {!errorPs && modelosEstado.length > 0 && (
          <MotionConfig reducedMotion="user">
            <div className="table-responsive">
              <table className="tabla-ps tabla-modelos">
                <thead>
                  <tr>
                    <th>Estado</th>
                    <th>Modelo</th>
                    <th>Tamaño</th>
                    <th>VRAM</th>
                    <th>Contexto</th>
                    <th>Expira</th>
                    <th>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {modelosEstado.map((m) => {
                    const deteniendo = deteniendoModelo === m.nombre
                    const meta = [m.familia, m.tamanoParametros, m.cuantizacion]
                      .filter(Boolean)
                      .join(' · ')
                    return (
                      <motion.tr
                        key={m.nombre}
                        layout="position"
                        transition={RESORTE_FILA}
                        className={m.activo ? 'fila-activa' : 'fila-inactiva'}
                      >
                        <td>
                          <span
                            className={`estado-modelo${m.activo ? ' activo' : ''}`}
                          >
                            <span className="punto-modelo" aria-hidden="true" />
                            {m.activo ? 'Activo' : 'Inactivo'}
                          </span>
                        </td>
                        <td>
                          <span className="modelo-nombre valor-mono">
                            {m.nombre}
                          </span>
                          {meta && (
                            <span className="modelo-meta valor-mono">{meta}</span>
                          )}
                        </td>
                        <td className="valor-mono">{formatearTamano(m.tamano)}</td>
                        <td className="valor-mono">
                          {m.activo ? formatearTamano(m.sizeVram) : '—'}
                        </td>
                        <td className="valor-mono">
                          {m.activo ? (m.contextLength ?? '—') : '—'}
                        </td>
                        <td className="valor-mono">
                          {m.activo ? formatearExpira(m.expiraEn) : '—'}
                        </td>
                        <td>
                          {m.activo && (
                            <button
                              type="button"
                              className="btn-bento btn-bento-peligro"
                              disabled={Boolean(deteniendoModelo)}
                              onClick={() => manejarDetenerModelo(m.nombre)}
                            >
                              <i className="ph-duotone ph-stop" aria-hidden="true" />{' '}
                              {deteniendo ? 'Deteniendo...' : 'Detener'}
                            </button>
                          )}
                        </td>
                      </motion.tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </MotionConfig>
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
