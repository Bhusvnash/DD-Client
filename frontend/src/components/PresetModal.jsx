/**
 * Modal para crear o editar un preset (nombre, modelo y parámetros). Entra y sale por el mismo camino
 * (resorte sin rebote), se cierra con Escape o clic en el fondo y mantiene el foco dentro del diálogo.
 */
import { useEffect, useRef } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'

const RESORTE = { type: 'spring', bounce: 0, duration: 0.3 }
const SELECTOR_FOCO =
  'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [href], [tabindex]:not([tabindex="-1"])'

export default function PresetModal({
  abierto,
  editando,
  form,
  setForm,
  modelos,
  modeloNoInstalado,
  error,
  onCerrar,
  onSubmit,
}) {
  const reducirMovimiento = useReducedMotion()
  const refDialogo = useRef(null)

  // Devuelve el foco al elemento que abrió el modal cuando se cierra.
  useEffect(() => {
    if (!abierto) return
    const previo = document.activeElement
    return () => {
      if (previo instanceof HTMLElement) previo.focus()
    }
  }, [abierto])

  function manejarTeclado(e) {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onCerrar()
      return
    }
    if (e.key !== 'Tab') return

    const enfocables = refDialogo.current?.querySelectorAll(SELECTOR_FOCO)
    if (!enfocables || enfocables.length === 0) return
    const primero = enfocables[0]
    const ultimo = enfocables[enfocables.length - 1]
    if (e.shiftKey && document.activeElement === primero) {
      e.preventDefault()
      ultimo.focus()
    } else if (!e.shiftKey && document.activeElement === ultimo) {
      e.preventDefault()
      primero.focus()
    }
  }

  const entradaSalida = reducirMovimiento
    ? { opacity: 0 }
    : { opacity: 0, scale: 0.96, y: 8, filter: 'blur(6px)' }

  return (
    <AnimatePresence>
      {abierto && (
        <motion.div
          key="fondo"
          className="modal-fondo"
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-preset"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={reducirMovimiento ? { duration: 0.15 } : RESORTE}
          onKeyDown={manejarTeclado}
          onClick={(e) => {
            if (e.target === e.currentTarget) onCerrar()
          }}
        >
          <motion.div
            ref={refDialogo}
            className="modal-dialogo modal-dialogo-ancho"
            initial={entradaSalida}
            animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
            exit={entradaSalida}
            transition={reducirMovimiento ? { duration: 0.15 } : RESORTE}
          >
            <form className="modal-contenido modal-sin-animacion" onSubmit={onSubmit}>
              <div className="modal-cabecera">
                <h2 className="modal-titulo" id="titulo-preset">
                  {editando ? 'Editar preset' : 'Nuevo preset'}
                </h2>
                <button
                  type="button"
                  className="modal-cerrar"
                  aria-label="Cerrar"
                  onClick={onCerrar}
                >
                  <i className="ph-duotone ph-x" aria-hidden="true" />
                </button>
              </div>

              <div className="modal-cuerpo modal-cuerpo-scroll">
                <div className="preset-editor-grid">
                  <div>
                    <label htmlFor="preset-nombre" className="etiqueta">
                      Nombre
                    </label>
                    <input
                      id="preset-nombre"
                      type="text"
                      className="campo"
                      placeholder="Ej. C# estricto"
                      autoFocus
                      value={form.nombre}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, nombre: e.target.value }))
                      }
                    />
                  </div>

                  <div>
                    <label htmlFor="preset-modelo" className="etiqueta">
                      Modelo (opcional)
                    </label>
                    <select
                      id="preset-modelo"
                      className="campo campo-mono"
                      value={form.modelo}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, modelo: e.target.value }))
                      }
                    >
                      <option value="">(Sin cambiar modelo)</option>
                      {modeloNoInstalado && (
                        <option value={form.modelo}>
                          {form.modelo} (no instalado)
                        </option>
                      )}
                      {modelos.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="bloque-campo">
                  <label htmlFor="preset-system" className="etiqueta">
                    System prompt del preset
                  </label>
                  <textarea
                    id="preset-system"
                    rows={4}
                    className="campo"
                    value={form.system}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, system: e.target.value }))
                    }
                  />
                </div>

                <div className="parametros-tres">
                  <div>
                    <label htmlFor="preset-temp" className="etiqueta">
                      Temperature
                    </label>
                    <input
                      id="preset-temp"
                      type="text"
                      inputMode="decimal"
                      className="campo campo-mono"
                      placeholder="Default"
                      value={form.temperature}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          temperature: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label htmlFor="preset-ctx" className="etiqueta">
                      num_ctx
                    </label>
                    <input
                      id="preset-ctx"
                      type="number"
                      min={256}
                      step={1}
                      className="campo campo-mono"
                      placeholder="Default"
                      value={form.numCtx}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, numCtx: e.target.value }))
                      }
                    />
                  </div>
                  <div>
                    <label htmlFor="preset-keepalive" className="etiqueta">
                      keep_alive
                    </label>
                    <input
                      id="preset-keepalive"
                      type="text"
                      className="campo campo-mono"
                      placeholder="10m"
                      value={form.keepAlive}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          keepAlive: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>

                {error && (
                  <p className="error-campo" role="alert">
                    {error}
                  </p>
                )}
              </div>

              <div className="modal-pie">
                <button type="button" className="btn-modal" onClick={onCerrar}>
                  Cancelar
                </button>
                <button type="submit" className="btn-modal btn-modal-primario">
                  {editando ? 'Actualizar preset' : 'Crear preset'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
