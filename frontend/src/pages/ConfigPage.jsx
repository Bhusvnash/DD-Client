/**
 * Página de configuración que permite modificar system prompt, temperature, num_ctx y monitorear modelos en memoria.
 */
// src/pages/ConfigPage.jsx
import { useState, useEffect } from 'react'
import { Link } from 'react-router'
import { obtenerPs } from '../services/api'
import { guardarAjustes, leerAjustesStorage } from '../services/settings'

const CONTEXTOS = [256, 512, 1024, 2048, 4096, 8192, 16384, 32768]

export default function ConfigPage() {
  const [form, setForm] = useState(() => {
    const guardados = leerAjustesStorage()
    return {
      system: guardados.system,
      temperature:
        guardados.temperature === null ? '' : String(guardados.temperature),
      numCtx: guardados.num_ctx === null ? '' : String(guardados.num_ctx),
    }
  })
  const [aviso, setAviso] = useState('')
  const [errTemp, setErrTemp] = useState('')
  const [modelos, setModelos] = useState([])
  const [errorPs, setErrorPs] = useState('')
  const [cargandoPs, setCargandoPs] = useState(true)

  const cargarPs = async () => {
    setCargandoPs(true)
    setErrorPs('')
    try {
      const m = await obtenerPs()
      setModelos(m)
      setErrorPs('')
    } catch (e) {
      setErrorPs(e.message)
      setModelos([])
    } finally {
      setCargandoPs(false)
    }
  }

  useEffect(() => {
    let cancelado = false
    async function cargarInicial() {
      try {
        const m = await obtenerPs()
        if (cancelado) return
        setModelos(m)
        setErrorPs('')
      } catch (e) {
        if (cancelado) return
        setErrorPs(e.message)
        setModelos([])
      } finally {
        if (!cancelado) setCargandoPs(false)
      }
    }
    cargarInicial()
    return () => {
      cancelado = true
    }
  }, [])

  function guardar(e) {
    e.preventDefault()
    setAviso('')

    // Validar temperature
    const tLimpio = form.temperature.trim().replace(',', '.')
    let tValor = null
    if (tLimpio !== '') {
      const n = Number(tLimpio)
      if (isNaN(n) || n < 0 || n > 2) {
        setErrTemp('Debe ser un número entre 0 y 2.')
        return
      }
      tValor = n
    }
    setErrTemp('')

    const cValor = form.numCtx === '' ? null : Number(form.numCtx)
    guardarAjustes({
      system: form.system,
      temperature: tValor,
      num_ctx: cValor,
    })
    setAviso('Guardado.')
  }

  return (
    <div className="contenido">
      <h1 className="titulo-pagina">Configuración</h1>
      <p className="subtitulo">
        Los cambios aplican desde el siguiente mensaje.
      </p>

      <form onSubmit={guardar}>
        <section className="tarjeta">
          <h2 className="tarjeta-titulo">System prompt</h2>
          <textarea
            className="campo system-prompt"
            rows={14}
            value={form.system}
            onChange={(e) => {
              setForm((prev) => ({ ...prev, system: e.target.value }))
              setAviso('')
            }}
          />
        </section>

        <section className="tarjeta">
          <h2 className="tarjeta-titulo">Parámetros</h2>
          <div className="parametros">
            <div>
              <label className="etiqueta">Temperature</label>
              <input
                className={`campo${errTemp ? ' invalido' : ''}`}
                type="text"
                inputMode="decimal"
                placeholder="Por defecto"
                value={form.temperature}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, temperature: e.target.value }))
                  setAviso('')
                  setErrTemp('')
                }}
              />
              {errTemp ? (
                <p className="error-campo">{errTemp}</p>
              ) : (
                <p className="pista">
                  0 a 2 · vacío = valor por defecto del modelo
                </p>
              )}
            </div>
            <div>
              <label className="etiqueta">num_ctx</label>
              <select
                className="campo"
                value={form.numCtx}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, numCtx: e.target.value }))
                  setAviso('')
                }}
              >
                <option value="">Por defecto</option>
                {CONTEXTOS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <p className="pista">
                Hasta 32768 · vacío = valor por defecto del modelo
              </p>
            </div>
          </div>
          <div className="acciones">
            <button type="submit" className="btn-guardar">
              Guardar
            </button>
            <Link className="btn-volver" to="/">
              <i className="bi bi-arrow-left" aria-hidden="true" /> Volver al
              chat
            </Link>
            {aviso && <span className="aviso-guardado">{aviso}</span>}
          </div>
        </section>
      </form>

      {/* Tabla de modelos en memoria */}
      <section className="tarjeta">
        <div className="tarjeta-cabecera">
          <h2 className="tarjeta-titulo">Modelos en memoria</h2>
          <button
            type="button"
            className="btn-exportar"
            disabled={cargandoPs}
            onClick={cargarPs}
          >
            <i className="bi bi-arrow-clockwise" aria-hidden="true" />{' '}
            Actualizar
          </button>
        </div>
        {errorPs && <p className="error-ps">{errorPs}</p>}
        {!errorPs && modelos.length === 0 && (
          <p className="vacio-ps">No hay modelos cargados en memoria.</p>
        )}
        {!errorPs && modelos.length > 0 && (
          <div className="table-responsive">
            <table className="tabla-ps">
              <thead>
                <tr>
                  <th>Modelo</th>
                  <th>Tamaño</th>
                  <th>VRAM</th>
                  <th>Contexto</th>
                  <th>Expira</th>
                </tr>
              </thead>
              <tbody>
                {modelos.map((m, i) => (
                  <tr key={i}>
                    <td>{m.name ?? m.model ?? ''}</td>
                    <td>{formatoTamano(m.size)}</td>
                    <td>{formatoTamano(m.size_vram)}</td>
                    <td>{m.context_length ?? ''}</td>
                    <td>{formatoExpira(m.expires_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

function formatoTamano(bytes) {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes)) return ''
  const unidades = ['B', 'KB', 'MB', 'GB', 'TB']
  let valor = bytes
  let i = 0
  while (valor >= 1000 && i < unidades.length - 1) {
    valor /= 1000
    i++
  }
  return valor.toFixed(i === 0 || valor >= 10 ? 0 : 1) + ' ' + unidades[i]
}

function formatoExpira(iso) {
  if (typeof iso !== 'string' || !iso) return ''
  const fecha = new Date(iso)
  if (isNaN(fecha.getTime())) return ''
  const diff = fecha.getTime() - Date.now()
  if (diff <= 0) return 'expirado'
  const min = Math.round(diff / 60000)
  if (min < 1) return '< 1 min'
  if (min < 60) return `en ${min} min`
  const h = Math.round(min / 60)
  if (h < 48) return `en ${h} h`
  const d = Math.round(h / 24)
  return `en ${d} d`
}
