/**
 * Panel de configuración: URL de Ollama, system prompt, parámetros (temperature, num_ctx, keep_alive),
 * valores por defecto/fábrica y CRUD de presets en localStorage.
 */
import { useEffect, useState } from 'react'
import { useChat } from '../contexts/ChatContext'
import { guardarConfiguracion, obtenerConfiguracion } from '../services/api'
import {
  DEFAULTS_FABRICA,
  KEEP_ALIVE_SUGERENCIAS,
  actualizarPreset,
  crearPreset,
  eliminarPreset,
  esKeepAliveValido,
  guardarAjustesSesion,
  guardarDefaults,
  leerAjustesStorage,
  leerPresets,
  restablecerDefaultsFabrica,
} from '../services/settings'
import DecryptedText from '../components/DecryptedText'

const CONTEXTOS_SUGERIDOS = [256, 512, 1024, 2048, 4096, 8192, 16384, 32768]

function ajustesAFormulario(ajustes) {
  return {
    system: ajustes.system ?? '',
    temperature:
      ajustes.temperature === null || ajustes.temperature === undefined
        ? ''
        : String(ajustes.temperature),
    numCtx:
      ajustes.num_ctx === null || ajustes.num_ctx === undefined
        ? ''
        : String(ajustes.num_ctx),
    keepAlive: ajustes.keep_alive || '10m',
  }
}

function validarUrlHttp(valor) {
  const limpia = valor.trim().replace(/\/+$/, '')
  if (!limpia || /\s/.test(limpia)) {
    return { error: 'Ingresa una URL válida sin espacios.' }
  }
  try {
    const parsed = new URL(limpia)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { error: 'La URL debe empezar por http:// o https://.' }
    }
    return { url: limpia }
  } catch {
    return { error: 'Formato de URL inválido (ej. http://127.0.0.1:11434).' }
  }
}

function parsearParametrosFormulario(form) {
  const errores = {}

  const tLimpio = form.temperature.trim().replace(',', '.')
  let temperature = null
  if (tLimpio !== '') {
    const n = Number(tLimpio)
    if (Number.isNaN(n) || n < 0 || n > 2) {
      errores.temperature = 'Debe ser un número entre 0 y 2.'
    } else {
      temperature = n
    }
  }

  const cLimpio = form.numCtx.trim()
  let num_ctx = null
  if (cLimpio !== '') {
    const n = Number(cLimpio)
    if (!Number.isInteger(n) || n < 256) {
      errores.numCtx = 'Debe ser un entero mayor o igual a 256.'
    } else {
      num_ctx = n
    }
  }

  const kLimpio = form.keepAlive.trim()
  if (!esKeepAliveValido(kLimpio)) {
    errores.keepAlive =
      'Duración inválida. Usa ej. 5m, 10m, 1h, 0 o -1.'
  }

  return {
    errores,
    ajustes: {
      system: form.system,
      temperature,
      num_ctx,
      keep_alive: kLimpio,
    },
  }
}

export default function ConfigPage() {
  const { state, dispatch, reintentarOllama, invalidarCacheDetalles } =
    useChat()

  // Conexión Ollama (RF-V2-02)
  const [urlOllama, setUrlOllama] = useState('')
  const [cargandoUrl, setCargandoUrl] = useState(true)
  const [guardandoUrl, setGuardandoUrl] = useState(false)
  const [errorUrl, setErrorUrl] = useState('')
  const [avisoUrl, setAvisoUrl] = useState('')

  // Parámetros y defaults (RF-V2-03)
  const [form, setForm] = useState(() =>
    ajustesAFormulario(leerAjustesStorage())
  )
  const [erroresForm, setErroresForm] = useState({})
  const [avisoForm, setAvisoForm] = useState('')

  // Presets (RF-V2-03 CA4)
  const [presets, setPresets] = useState(() => leerPresets())
  const [presetEditId, setPresetEditId] = useState(null)
  const [presetForm, setPresetForm] = useState(() => ({
    nombre: '',
    modelo: '',
    ...ajustesAFormulario(leerAjustesStorage()),
  }))
  const [errorPreset, setErrorPreset] = useState('')
  const [avisoPreset, setAvisoPreset] = useState('')

  useEffect(() => {
    let cancelado = false
    async function cargarUrl() {
      try {
        const datos = await obtenerConfiguracion()
        if (cancelado) return
        setUrlOllama(datos?.ollamaBaseUrl ?? '')
        setErrorUrl('')
      } catch (err) {
        if (cancelado) return
        setErrorUrl(
          err?.message ?? 'No se pudo consultar la URL de Ollama.'
        )
      } finally {
        if (!cancelado) setCargandoUrl(false)
      }
    }
    cargarUrl()
    return () => {
      cancelado = true
    }
  }, [])

  async function manejarGuardarUrl(e) {
    e.preventDefault()
    setAvisoUrl('')
    const res = validarUrlHttp(urlOllama)
    if (res.error) {
      setErrorUrl(res.error)
      return
    }

    setErrorUrl('')
    setGuardandoUrl(true)
    try {
      const resp = await guardarConfiguracion(res.url)
      setUrlOllama(resp?.ollamaBaseUrl ?? res.url)
      setAvisoUrl('URL guardada y aplicada.')
      invalidarCacheDetalles()
      reintentarOllama()
    } catch (err) {
      setErrorUrl(err?.message ?? 'No se pudo guardar la URL de Ollama.')
    } finally {
      setGuardandoUrl(false)
    }
  }

  function guardarComo(destino) {
    setAvisoForm('')
    const { errores, ajustes } = parsearParametrosFormulario(form)
    setErroresForm(errores)
    if (Object.keys(errores).length > 0) return

    if (destino === 'defaults') {
      guardarDefaults(ajustes)
      setAvisoForm('Guardado como valores por defecto y en esta sesión.')
    } else {
      guardarAjustesSesion(ajustes)
      setAvisoForm('Aplicado a la sesión actual.')
    }
  }

  function manejarRestablecerFabrica() {
    const fabrica = restablecerDefaultsFabrica()
    setForm(ajustesAFormulario(fabrica))
    setErroresForm({})
    setAvisoForm('Valores de fábrica restablecidos.')
  }

  function abrirNuevoPresetDesdeActual() {
    setPresetEditId(null)
    setErrorPreset('')
    setAvisoPreset('')
    setPresetForm({
      nombre: '',
      modelo: state.modeloActual || '',
      ...form,
    })
  }

  function editarPresetItem(preset) {
    setPresetEditId(preset.id)
    setErrorPreset('')
    setAvisoPreset('')
    setPresetForm({
      nombre: preset.nombre,
      modelo: preset.modelo ?? '',
      ...ajustesAFormulario(preset),
    })
  }

  function manejarGuardarPreset(e) {
    e.preventDefault()
    setAvisoPreset('')
    const nombre = presetForm.nombre.trim()
    if (!nombre) {
      setErrorPreset('El nombre del preset es obligatorio.')
      return
    }

    const { errores, ajustes } = parsearParametrosFormulario(presetForm)
    const primerError =
      errores.temperature || errores.numCtx || errores.keepAlive
    if (primerError) {
      setErrorPreset(primerError)
      return
    }

    setErrorPreset('')
    try {
      const payload = {
        nombre,
        modelo: presetForm.modelo.trim(),
        ...ajustes,
      }
      if (presetEditId) {
        actualizarPreset(presetEditId, payload)
        setAvisoPreset(`Preset "${nombre}" actualizado.`)
      } else {
        crearPreset(payload)
        setAvisoPreset(`Preset "${nombre}" guardado.`)
      }
      setPresets(leerPresets())
      setPresetEditId(null)
      setPresetForm({
        nombre: '',
        modelo: '',
        ...ajustesAFormulario(DEFAULTS_FABRICA),
      })
    } catch (err) {
      setErrorPreset(err?.message ?? 'No se pudo guardar el preset.')
    }
  }

  function aplicarPresetItem(preset) {
    const ajustesAplicados = guardarAjustesSesion(preset)
    setForm(ajustesAFormulario(ajustesAplicados))
    setErroresForm({})
    setAvisoForm(`Preset "${preset.nombre}" aplicado a la sesión.`)

    if (preset.modelo) {
      if (state.modelos.includes(preset.modelo)) {
        dispatch({ type: 'SET_MODELO', modelo: preset.modelo })
        setAvisoPreset(`Preset "${preset.nombre}" y modelo aplicados.`)
      } else {
        setAvisoPreset(
          `Parámetros aplicados; el modelo "${preset.modelo}" no está instalado.`
        )
      }
    } else {
      setAvisoPreset(`Preset "${preset.nombre}" aplicado.`)
    }
  }

  function eliminarPresetItem(id) {
    const actualizada = eliminarPreset(id)
    setPresets(actualizada)
    if (presetEditId === id) {
      setPresetEditId(null)
    }
    setAvisoPreset('Preset eliminado.')
  }

  const modeloPresetNoInstalado =
    presetForm.modelo && !state.modelos.includes(presetForm.modelo)

  return (
    <div className="contenido pagina-contenido bento-grid">
      <div className="cabecera-seccion">
        <div>
          <DecryptedText
            text="CONFIGURACIÓN DEL CLIENTE"
            animateOn="mount"
            className="seccion-kicker"
          />
          <h1 className="titulo-pagina">Parámetros, conexión y presets</h1>
          <p className="subtitulo">
            Los parámetros de chat aplican desde el siguiente envío.
          </p>
        </div>
      </div>

      {/* Bloque 1: URL de Ollama */}
      <section className="tarjeta">
        <div className="tarjeta-cabecera">
          <h2 className="tarjeta-titulo">URL de Ollama</h2>
          <span className="etiqueta-estado-url">
            {cargandoUrl ? 'Cargando...' : 'config.json'}
          </span>
        </div>

        <form className="fila-url" onSubmit={manejarGuardarUrl}>
          <div className="campo-crece">
            <label htmlFor="input-ollama-url" className="visually-hidden">
              URL base de Ollama
            </label>
            <input
              id="input-ollama-url"
              type="text"
              className={`campo campo-mono${errorUrl ? ' invalido' : ''}`}
              placeholder="http://127.0.0.1:11434"
              value={urlOllama}
              disabled={cargandoUrl || guardandoUrl}
              onChange={(e) => {
                setUrlOllama(e.target.value)
                setErrorUrl('')
                setAvisoUrl('')
              }}
            />
          </div>
          <button
            type="submit"
            className="btn-bento btn-bento-primario"
            disabled={cargandoUrl || guardandoUrl}
          >
            {guardandoUrl ? 'Guardando...' : 'Guardar URL'}
          </button>
        </form>
        {errorUrl && <p className="error-campo">{errorUrl}</p>}
        {avisoUrl && <p className="aviso-guardado">{avisoUrl}</p>}
        {!errorUrl && !avisoUrl && (
          <p className="pista">
            Acepta http:// o https://. Aplica inmediatamente sin reiniciar el
            servidor.
          </p>
        )}
      </section>

      {/* Bloque 2: Parámetros del chat */}
      <section className="tarjeta">
        <div className="tarjeta-cabecera">
          <h2 className="tarjeta-titulo">System prompt y parámetros</h2>
          <button
            type="button"
            className="btn-bento btn-bento-peligro-suave"
            onClick={manejarRestablecerFabrica}
          >
            Restablecer fábrica
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            guardarComo('sesion')
          }}
        >
          <div className="bloque-campo">
            <label htmlFor="cfg-system" className="etiqueta">
              System prompt
            </label>
            <textarea
              id="cfg-system"
              className="campo system-prompt"
              rows={6}
              value={form.system}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, system: e.target.value }))
                setAvisoForm('')
              }}
            />
          </div>

          <div className="parametros-tres">
            <div>
              <label htmlFor="cfg-temp" className="etiqueta">
                Temperature
              </label>
              <input
                id="cfg-temp"
                className={`campo campo-mono${erroresForm.temperature ? ' invalido' : ''}`}
                type="text"
                inputMode="decimal"
                placeholder="Por defecto"
                value={form.temperature}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, temperature: e.target.value }))
                  setErroresForm((prev) => ({ ...prev, temperature: '' }))
                  setAvisoForm('')
                }}
              />
              {erroresForm.temperature ? (
                <p className="error-campo">{erroresForm.temperature}</p>
              ) : (
                <p className="pista">0 a 2 · vacío = default del modelo</p>
              )}
            </div>

            <div>
              <label htmlFor="cfg-numctx" className="etiqueta">
                num_ctx
              </label>
              <input
                id="cfg-numctx"
                list="lista-num-ctx"
                type="number"
                min={256}
                step={1}
                placeholder="Por defecto"
                className={`campo campo-mono${erroresForm.numCtx ? ' invalido' : ''}`}
                value={form.numCtx}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, numCtx: e.target.value }))
                  setErroresForm((prev) => ({ ...prev, numCtx: '' }))
                  setAvisoForm('')
                }}
              />
              <datalist id="lista-num-ctx">
                {CONTEXTOS_SUGERIDOS.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
              {erroresForm.numCtx ? (
                <p className="error-campo">{erroresForm.numCtx}</p>
              ) : (
                <p className="pista">Entero ≥ 256 · vacío = default</p>
              )}
            </div>

            <div>
              <label htmlFor="cfg-keepalive" className="etiqueta">
                keep_alive
              </label>
              <input
                id="cfg-keepalive"
                type="text"
                className={`campo campo-mono${erroresForm.keepAlive ? ' invalido' : ''}`}
                placeholder="10m"
                value={form.keepAlive}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, keepAlive: e.target.value }))
                  setErroresForm((prev) => ({ ...prev, keepAlive: '' }))
                  setAvisoForm('')
                }}
              />
              <div className="chips-sugerencias">
                {KEEP_ALIVE_SUGERENCIAS.map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    className={`chip-opcion${form.keepAlive.trim() === sug ? ' activo' : ''}`}
                    onClick={() => {
                      setForm((prev) => ({ ...prev, keepAlive: sug }))
                      setErroresForm((prev) => ({ ...prev, keepAlive: '' }))
                      setAvisoForm('')
                    }}
                  >
                    {sug}
                  </button>
                ))}
              </div>
              {erroresForm.keepAlive ? (
                <p className="error-campo">{erroresForm.keepAlive}</p>
              ) : (
                <p className="pista">
                  Tiempo en memoria (ej. 10m, 1h, 0 descarga, -1 fijo)
                </p>
              )}
            </div>
          </div>

          <div className="acciones">
            <button type="submit" className="btn-bento btn-bento-primario">
              Aplicar a sesión
            </button>
            <button
              type="button"
              className="btn-bento"
              onClick={() => guardarComo('defaults')}
            >
              Guardar como valores por defecto
            </button>
            {avisoForm && <span className="aviso-guardado">{avisoForm}</span>}
          </div>
        </form>
      </section>

      {/* Bloque 3: Presets */}
      <section className="tarjeta">
        <div className="tarjeta-cabecera">
          <h2 className="tarjeta-titulo">Presets guardados</h2>
          <button
            type="button"
            className="btn-bento"
            onClick={abrirNuevoPresetDesdeActual}
          >
            <i className="bi bi-plus-lg" aria-hidden="true" /> Cargar actuales
            al editor
          </button>
        </div>

        <div className="presets-layout">
          <div className="presets-lista-wrap">
            {presets.length === 0 ? (
              <p className="vacio-ps">
                Aún no tienes presets guardados en este navegador.
              </p>
            ) : (
              <ul className="presets-lista">
                {presets.map((p) => (
                  <li key={p.id} className="preset-item">
                    <div className="preset-info">
                      <strong className="preset-nombre">{p.nombre}</strong>
                      <div className="preset-meta">
                        {p.modelo && <span>{p.modelo}</span>}
                        <span>keep_alive: {p.keep_alive}</span>
                        {p.temperature !== null && (
                          <span>temp: {p.temperature}</span>
                        )}
                        {p.num_ctx !== null && <span>ctx: {p.num_ctx}</span>}
                      </div>
                    </div>
                    <div className="preset-acciones">
                      <button
                        type="button"
                        className="btn-bento btn-bento-primario"
                        onClick={() => aplicarPresetItem(p)}
                      >
                        Aplicar
                      </button>
                      <button
                        type="button"
                        className="btn-bento"
                        onClick={() => editarPresetItem(p)}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="btn-bento btn-bento-peligro-suave"
                        onClick={() => eliminarPresetItem(p.id)}
                      >
                        Eliminar
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <form className="preset-editor" onSubmit={manejarGuardarPreset}>
            <h3 className="subtitulo-bloque">
              {presetEditId ? 'Editar preset' : 'Nuevo preset'}
            </h3>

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
                  value={presetForm.nombre}
                  onChange={(e) => {
                    setPresetForm((prev) => ({
                      ...prev,
                      nombre: e.target.value,
                    }))
                    setErrorPreset('')
                  }}
                />
              </div>

              <div>
                <label htmlFor="preset-modelo" className="etiqueta">
                  Modelo (opcional)
                </label>
                <select
                  id="preset-modelo"
                  className="campo campo-mono"
                  value={presetForm.modelo}
                  onChange={(e) =>
                    setPresetForm((prev) => ({
                      ...prev,
                      modelo: e.target.value,
                    }))
                  }
                >
                  <option value="">(Sin cambiar modelo)</option>
                  {modeloPresetNoInstalado && (
                    <option value={presetForm.modelo}>
                      {presetForm.modelo} (no instalado)
                    </option>
                  )}
                  {state.modelos.map((m) => (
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
                rows={3}
                className="campo"
                value={presetForm.system}
                onChange={(e) =>
                  setPresetForm((prev) => ({ ...prev, system: e.target.value }))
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
                  value={presetForm.temperature}
                  onChange={(e) =>
                    setPresetForm((prev) => ({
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
                  value={presetForm.numCtx}
                  onChange={(e) =>
                    setPresetForm((prev) => ({
                      ...prev,
                      numCtx: e.target.value,
                    }))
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
                  value={presetForm.keepAlive}
                  onChange={(e) =>
                    setPresetForm((prev) => ({
                      ...prev,
                      keepAlive: e.target.value,
                    }))
                  }
                />
              </div>
            </div>

            {errorPreset && <p className="error-campo">{errorPreset}</p>}
            {avisoPreset && <p className="aviso-guardado">{avisoPreset}</p>}

            <div className="acciones">
              <button type="submit" className="btn-bento btn-bento-primario">
                {presetEditId ? 'Actualizar preset' : 'Crear preset'}
              </button>
              {presetEditId && (
                <button
                  type="button"
                  className="btn-bento"
                  onClick={() => {
                    setPresetEditId(null)
                    setErrorPreset('')
                    setPresetForm({
                      nombre: '',
                      modelo: '',
                      ...form,
                    })
                  }}
                >
                  Cancelar edición
                </button>
              )}
            </div>
          </form>
        </div>
      </section>
    </div>
  )
}
