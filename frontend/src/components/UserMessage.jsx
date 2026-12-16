/**
 * Componente de mensaje del usuario con botones Copiar y Editar (reenvío desde ese turno).
 */
import { memo, useEffect, useRef, useState } from 'react'

export default memo(function UserMessage({
  index,
  content,
  generando,
  onEditar,
}) {
  const [copiado, setCopiado] = useState(false)
  const [editando, setEditando] = useState(false)
  const [borrador, setBorrador] = useState(content)
  const textareaRef = useRef(null)
  const timerCopiaRef = useRef(null)

  useEffect(() => {
    return () => {
      if (timerCopiaRef.current !== null) clearTimeout(timerCopiaRef.current)
    }
  }, [])

  useEffect(() => {
    if (!editando || !textareaRef.current) return
    const el = textareaRef.current
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 260)}px`
  }, [editando, borrador])

  function copiarMensaje() {
    if (!navigator.clipboard?.writeText) return
    navigator.clipboard
      .writeText(content)
      .then(() => {
        setCopiado(true)
        if (timerCopiaRef.current !== null) clearTimeout(timerCopiaRef.current)
        timerCopiaRef.current = setTimeout(() => {
          setCopiado(false)
        }, 1500)
      })
      .catch(() => {})
  }

  function iniciarEdicion() {
    if (generando) return
    setBorrador(content)
    setEditando(true)
  }

  function cancelarEdicion() {
    setBorrador(content)
    setEditando(false)
  }

  async function guardarYReenviar(e) {
    e.preventDefault()
    if (generando || borrador.trim() === '') return
    setEditando(false)
    await onEditar(index, borrador)
  }

  return (
    <article className="msg msg-usuario">
      <div className="msg-cabecera">
        <span className="rol">Usuario</span>
        <div className="msg-acciones">
          <button
            type="button"
            className="btn-msg-accion"
            onClick={copiarMensaje}
            aria-label="Copiar mensaje del usuario"
          >
            <i
              className={`ph-duotone ${copiado ? 'ph-check' : 'ph-clipboard'}`}
              aria-hidden="true"
            />
            <span>{copiado ? '¡Copiado!' : 'Copiar'}</span>
          </button>
          {!generando && !editando && (
            <button
              type="button"
              className="btn-msg-accion"
              onClick={iniciarEdicion}
              aria-label="Editar mensaje"
            >
              <i className="ph-duotone ph-pencil-simple" aria-hidden="true" />
              <span>Editar</span>
            </button>
          )}
        </div>
      </div>

      {editando ? (
        <form className="editor-mensaje" onSubmit={guardarYReenviar}>
          <textarea
            ref={textareaRef}
            className="campo editor-textarea"
            rows={2}
            value={borrador}
            onChange={(e) => setBorrador(e.target.value)}
            aria-label="Editar mensaje del usuario"
            autoFocus
          />
          <div className="editor-acciones">
            <button
              type="button"
              className="btn-bento"
              onClick={cancelarEdicion}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-bento btn-bento-primario"
              disabled={generando || borrador.trim() === ''}
            >
              Guardar y reenviar
            </button>
          </div>
        </form>
      ) : (
        <p className="texto-usuario">{content}</p>
      )}
    </article>
  )
})
