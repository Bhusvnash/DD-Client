/**
 * Diálogo modal de exportación: solicita título obligatorio y muestra la ruta guardada con opción de copiarla.
 */
import { useEffect, useRef, useState } from 'react'

function ContenidoExportDialog({
  modo,
  tituloInicial,
  ruta,
  error,
  exportando,
  onConfirmarTitulo,
  onClose,
}) {
  const [titulo, setTitulo] = useState(tituloInicial || '')
  const [errorLocal, setErrorLocal] = useState('')
  const [copiado, setCopiado] = useState(false)
  const timerCopiaRef = useRef(null)

  useEffect(() => {
    return () => {
      if (timerCopiaRef.current !== null) clearTimeout(timerCopiaRef.current)
    }
  }, [])

  async function copiarRuta() {
    if (!navigator.clipboard?.writeText) return
    try {
      await navigator.clipboard.writeText(ruta)
      setCopiado(true)
      if (timerCopiaRef.current !== null) clearTimeout(timerCopiaRef.current)
      timerCopiaRef.current = setTimeout(() => setCopiado(false), 1500)
    } catch {
      // portapapeles no disponible
    }
  }

  function handleSubmit(e) {
    e.preventDefault()
    const limpio = titulo.trim()
    if (!limpio) {
      setErrorLocal('El título es obligatorio.')
      return
    }
    setErrorLocal('')
    onConfirmarTitulo(limpio)
  }

  if (modo === 'titulo') {
    const errorVisible = errorLocal || error
    return (
      <form onSubmit={handleSubmit}>
        <div className="modal-cabecera">
          <h5 className="modal-titulo" id="titulo-exportada">
            Exportar charla
          </h5>
          <button
            type="button"
            className="modal-cerrar"
            aria-label="Cerrar"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <div className="modal-cuerpo">
          <label htmlFor="input-titulo-charla" className="etiqueta">
            Título de la charla
          </label>
          <input
            id="input-titulo-charla"
            type="text"
            className={`campo${errorVisible ? ' invalido' : ''}`}
            placeholder="Ej. Guía LINQ en C#"
            value={titulo}
            onChange={(e) => {
              setTitulo(e.target.value)
              setErrorLocal('')
            }}
            autoFocus
          />
          {errorVisible ? (
            <p className="error-campo">{errorVisible}</p>
          ) : (
            <p className="pista">
              Se guardará como archivo Markdown sin duplicar si ya existe.
            </p>
          )}
        </div>
        <div className="modal-pie">
          <button
            type="button"
            className="btn-modal"
            disabled={exportando}
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="btn-modal btn-modal-primario"
            disabled={exportando || titulo.trim() === ''}
          >
            {exportando ? 'Guardando...' : 'Guardar .md'}
          </button>
        </div>
      </form>
    )
  }

  return (
    <>
      <div className="modal-cabecera">
        <h5 className="modal-titulo" id="titulo-exportada">
          Charla exportada
        </h5>
        <button
          type="button"
          className="modal-cerrar"
          aria-label="Cerrar"
          onClick={onClose}
        >
          ×
        </button>
      </div>
      <div className="modal-cuerpo">
        <p className="modal-etiqueta">Se guardó en:</p>
        <input
          type="text"
          className="campo"
          id="ruta-exportada"
          value={ruta}
          readOnly
        />
      </div>
      <div className="modal-pie">
        <button
          type="button"
          className="btn-modal btn-modal-primario"
          id="copiar-ruta"
          onClick={copiarRuta}
        >
          {copiado ? '¡Copiado!' : 'Copiar ruta'}
        </button>
        <button type="button" className="btn-modal" onClick={onClose}>
          Cerrar
        </button>
      </div>
    </>
  )
}

export default function ExportDialog({
  abierto,
  modo,
  tituloInicial,
  ruta,
  error,
  exportando,
  onConfirmarTitulo,
  onClose,
}) {
  useEffect(() => {
    if (!abierto) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [abierto, onClose])

  if (!abierto) return null

  return (
    <div
      className="modal-fondo"
      id="modal-exportada"
      tabIndex={-1}
      role="dialog"
      aria-labelledby="titulo-exportada"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal-dialogo">
        <div className="modal-contenido" onClick={(e) => e.stopPropagation()}>
          <ContenidoExportDialog
            key={`${modo}-${tituloInicial ?? ''}`}
            modo={modo}
            tituloInicial={tituloInicial}
            ruta={ruta}
            error={error}
            exportando={exportando}
            onConfirmarTitulo={onConfirmarTitulo}
            onClose={onClose}
          />
        </div>
      </div>
    </div>
  )
}
