# Migración: Vanilla JS → React

Guía paso a paso para convertir el frontend vanilla (`legacy/front-vanilla/`) al proyecto React (`frontend/`).

---

## Índice

- [X] 1. [Inventario del frontend vanilla](#1-inventario-del-frontend-vanilla)
- [X] 2. [Mapa de equivalencias vanilla → React](#2-mapa-de-equivalencias-vanilla--react)
- [X] 3. [Paso 0 — Preparar el proyecto React](#paso-0--preparar-el-proyecto-react)
- [x] 4. [Paso 1 — Capa de API (`services/api.js`)](#paso-1--capa-de-api)
- [X] 5. [Paso 2 — Renderizado de Markdown (`hooks/useMarkdown.js`)](#paso-2--renderizado-de-markdown)
- [X] 6. [Paso 3 — Estado global con Context (`contexts/ChatContext.jsx`)](#paso-3--estado-global-con-context)
- [X] 7. [Paso 4 — Componente `Sidebar` (barra lateral)](#paso-4--componente-sidebar)
- [X] 8. [Paso 5 — Componente `ModelSelector`](#paso-5--componente-modelselector)
- [x] 9. [Paso 6 — Componentes de mensajes (`MessageList`, `UserMessage`, `AssistantMessage`)](#paso-6--componentes-de-mensajes)
- [x] 10. [Paso 7 — Componente `Composer` (entrada de texto)](#paso-7--componente-composer)
- [x] 11. [Paso 8 — Componente `ExportModal`](#paso-8--componente-exportmodal)
- [x] 12. [Paso 9 — Página de Configuración (`pages/ConfigPage.jsx`)](#paso-9--página-de-configuración)
- [x] 13. [Paso 10 — Enrutamiento con React Router](#paso-10--enrutamiento-con-react-router)
- [x] 14. [Paso 11 — Estilos CSS](#paso-11--estilos-css)
- [] 15. [Paso 12 — Build y verificación final](#paso-12--build-y-verificación-final)
- [] 16. [Diagrama de componentes final](#diagrama-de-componentes-final)

---

## 1. Inventario del frontend vanilla

| Archivo vanilla      | Responsabilidad                                                                                                                       |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `index.html`         | Layout principal: sidebar + panel de chat + modals de exportación y descarte                                                          |
| `configuracion.html` | Página de ajustes: system prompt, temperature, num_ctx, tabla de modelos en memoria                                                   |
| `js/api.js`          | Llamadas HTTP al backend (`/api/estado`, `/api/modelos`, `/api/ps`, `/api/chat`, `/api/exportar`) y system prompt por defecto         |
| `js/chat.js`         | Lógica del chat: enviar texto, streaming NDJSON, historial en memoria, snapshot en `sessionStorage`, detección de charla sin exportar |
| `js/ui.js`           | Manipulación DOM: pintar mensajes, estado de Ollama, selector de modelos, habilitar/deshabilitar controles                            |
| `js/export.js`       | Exportar charla a archivo via `POST /api/exportar`, modal de ruta, copiar al portapapeles                                             |
| `js/barra.js`        | Toggle de la barra lateral (expandida/colapsada) persistido en `sessionStorage`                                                       |
| `js/markdown.js`     | Renderizar Markdown con `marked`, sanitizar con `DOMPurify`, resaltar código con `highlight.js`                                       |
| `css/app.css`        | Todos los estilos: layout grid, tema oscuro verde, barra lateral, mensajes, composer, tarjetas de configuración                       |
| `lib/`               | Librerías vendored: Bootstrap, Bootstrap Icons, marked, DOMPurify, highlight.js                                                       |

### Patrones del código vanilla a migrar

- **Estado global** → variables en closures IIFE, compartidas por `window.estado`
- **Comunicación entre módulos** → `window.api`, `window.ui`, `window.markdown`, `window.exportarCharla`, `window.actualizarBotonExportar`
- **Persistencia** → `sessionStorage` con claves `ollamaClient.ajustes`, `ollamaClient.charla`, `ollamaClient.barra`
- **Navegación** → links directos entre `index.html` y `configuracion.html` (recarga completa)
- **Streaming** → lectura manual de `ReadableStream` con `getReader()` + `TextDecoder`

---

## 2. Mapa de equivalencias vanilla → React

| Concepto vanilla                                | Equivalente React                                                      |
| ----------------------------------------------- | ---------------------------------------------------------------------- |
| `window.estado` (objeto mutable)                | `useReducer` / `useState` dentro de un Context                         |
| `window.api.*` funciones globales               | Módulo ES `services/api.js` importado donde se necesite                |
| `window.ui.*` funciones de DOM                  | Componentes JSX declarativos, estado → render automático               |
| `window.markdown.renderizarMarkdown()`          | Hook `useMarkdown(texto)` que devuelve HTML sanitizado                 |
| `sessionStorage` persistencia                   | Custom hook `useSessionStorage(clave, valorInicial)`                   |
| `document.getElementById(...)` + mutaciones DOM | Props y `useState` / `useRef`                                          |
| `addEventListener("click", ...)`                | Prop `onClick={handler}`                                               |
| Modals Bootstrap (JS imperativo)                | Estado booleano + renderizado condicional (o `react-bootstrap`)        |
| Dos archivos `.html` separados                  | React Router: `<Route path="/" />` y `<Route path="/configuracion" />` |

---

## Paso 0 — Preparar el proyecto React

El proyecto React ya existe en `frontend/` con Vite + React 19. Ya tiene las dependencias equivalentes instaladas:

```
bootstrap, bootstrap-icons, dompurify, highlight.js, marked, react, react-dom
```

### 0.1 Instalar React Router

```bash
cd frontend
pnpm add react-router
```

### 0.2 Crear estructura de carpetas

```
frontend/src/
├── main.jsx
├── App.jsx
├── assets/
│   └── fonts/          ← copiar consola-*.woff2 desde legacy
├── styles/
│   └── app.css         ← migrar desde legacy/css/app.css
├── services/
│   └── api.js
├── hooks/
│   ├── useMarkdown.js
│   └── useSessionStorage.js
├── contexts/
│   └── ChatContext.jsx
├── components/
│   ├── Sidebar.jsx
│   ├── ModelSelector.jsx
│   ├── MessageList.jsx
│   ├── UserMessage.jsx
│   ├── AssistantMessage.jsx
│   ├── CodeBlock.jsx
│   ├── Composer.jsx
│   ├── ExportModal.jsx
│   ├── DiscardModal.jsx
│   ├── OllamaStatus.jsx
│   └── RunningModelsTable.jsx
├── pages/
│   ├── ChatPage.jsx
│   └── ConfigPage.jsx
```

### 0.3 Copiar fuentes

```bash
cp -r legacy/front-vanilla/fonts frontend/src/assets/fonts
```

---

## Paso 1 — Capa de API

**Origen:** `js/api.js` → **Destino:** `src/services/api.js`

Convertir las funciones del IIFE a exports ES modules. Eliminar `window.api`.

```js
// src/services/api.js

export const SYSTEM_POR_DEFECTO = [
  '<role>',
  'Eres un ayudante capaz. Resuelves dudas de programación y también preguntas generales.',
  '</role>',
  '<instructions>',
  'Responde en español, directo y claro. La primera frase ya debe contestar.',
  'Cuando sirva, entrega el código completo y correcto, y explica solo lo que no se entiende al leerlo.',
  'Si hay varias formas, usa la más simple que resuelva el problema y nómbrala en una línea.',
  'Deja en su idioma original los nombres de código, los comandos y los términos técnicos.',
  '</instructions>',
  '<constraints>',
  'No des rodeos, introducciones ni cierres de cortesía.',
  'No repitas la pregunta ni hagas un resumen final, salvo que te lo pidan.',
  'Si falta un dato sin el cual no puedes responder, pregunta solo por ese dato.',
  '</constraints>',
].join('\n')

const SYSTEM_ANTERIOR = [
  '<role>',
  'Eres un asistente de código general.',
  '</role>',
  '<instructions>',
  'Tu trabajo es responder las preguntas de la manera más corta y simple.',
  'Prioriza el código.',
  'Responde siempre en español, a menos que sea un término técnico.',
  '</instructions>',
].join('\n')

export function normalizarSystem(texto) {
  if (texto === 'Responde en español.' || texto === SYSTEM_ANTERIOR)
    return SYSTEM_POR_DEFECTO
  return typeof texto === 'string' ? texto : SYSTEM_POR_DEFECTO
}

export async function obtenerEstado() {
  const resp = await fetch('/api/estado')
  if (!resp.ok) throw new Error('No se pudo consultar el estado de Ollama.')
  return resp.json()
}

export async function obtenerModelos() {
  const resp = await fetch('/api/modelos')
  if (!resp.ok) throw new Error('No se pudieron leer los modelos.')
  const datos = await resp.json()
  return Array.isArray(datos) ? datos : []
}

export async function obtenerPs() {
  const resp = await fetch('/api/ps')
  let datos = {}
  try {
    datos = await resp.json()
  } catch {
    datos = {}
  }
  if (!resp.ok || (datos && typeof datos.error === 'string'))
    throw new Error(
      typeof datos.error === 'string'
        ? datos.error
        : 'No se pudieron leer los modelos en memoria.'
    )
  return Array.isArray(datos) ? datos : []
}

export function enviarChat(peticion, signal) {
  return fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(peticion),
    signal,
  })
}

export async function exportarCharla(mensajes) {
  const resp = await fetch('/api/exportar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: mensajes }),
  })
  let datos = {}
  try {
    datos = await resp.json()
  } catch {
    datos = {}
  }
  if (!resp.ok)
    throw new Error(
      typeof datos.error === 'string'
        ? datos.error
        : 'No se pudo guardar el archivo.'
    )
  return datos
}
```

> **Cambios clave vs vanilla:**
>
> - Todo export nombrado, sin `window.api`
> - `exportarCharla` se extrae de `export.js` a `api.js` (es una llamada HTTP)

---

## Paso 2 — Renderizado de Markdown

**Origen:** `js/markdown.js` → **Destino:** `src/hooks/useMarkdown.js`

```js
// src/hooks/useMarkdown.js
import { useMemo } from 'react'
import { marked, Renderer } from 'marked'
import DOMPurify from 'dompurify'
import hljs from 'highlight.js'

function escaparHtml(texto) {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

// Configurar renderer una sola vez
const renderer = new Renderer()
renderer.code = function (token) {
  const texto = typeof token.text === 'string' ? token.text : ''
  const lang = String(token.lang ?? '')
    .trim()
    .split(/\s+/)[0]
  const lenguaje = /^[\w#+.-]+$/.test(lang) ? lang : ''

  let codigo
  try {
    const resultado =
      lenguaje && hljs.getLanguage(lenguaje)
        ? hljs.highlight(texto, { language: lenguaje, ignoreIllegals: true })
        : hljs.highlightAuto(texto)
    codigo = resultado.value
  } catch {
    codigo = escaparHtml(texto)
  }

  const etiqueta = lenguaje
    ? `<span class="lenguaje">${escaparHtml(lenguaje)}</span>`
    : `<span class="lenguaje"></span>`

  return (
    `<div class="bloque-codigo">` +
    `<div class="bloque-cabecera">${etiqueta}` +
    `<button type="button" class="btn-copiar" data-code="${escaparHtml(texto)}">` +
    `<i class="bi bi-clipboard" aria-hidden="true"></i>` +
    `<span class="btn-copiar-texto">Copiar</span></button></div>` +
    `<pre><code class="hljs${lenguaje ? ` language-${lenguaje}` : ''}">${codigo}</code></pre></div>`
  )
}

marked.use({ renderer, gfm: true })

// Hook de DOMPurify para links externos
DOMPurify.addHook('afterSanitizeAttributes', (nodo) => {
  if (nodo.tagName !== 'A') return
  nodo.setAttribute('target', '_blank')
  nodo.setAttribute('rel', 'noopener noreferrer')
})

export function renderizarMarkdown(texto) {
  const origen = typeof texto === 'string' ? texto : ''
  let html
  try {
    html = marked.parse(origen)
  } catch {
    html = `<p>${escaparHtml(origen)}</p>`
  }
  return DOMPurify.sanitize(html)
}

/** Hook que memoiza la conversión markdown → HTML sanitizado */
export function useMarkdown(texto) {
  return useMemo(() => renderizarMarkdown(texto), [texto])
}
```

> **Cambios clave vs vanilla:**
>
> - `highlight.js` se aplica en el renderer directamente (no en un paso posterior sobre el DOM)
> - Se expone como hook memoizado para evitar re-renders innecesarios
> - El botón "Copiar" usa `data-code` para el event handler delegado en React

---

## Paso 3 — Estado global con Context

**Origen:** `window.estado`, lógica repartida en `chat.js` / `export.js` → **Destino:** `src/contexts/ChatContext.jsx`

```jsx
// src/contexts/ChatContext.jsx
import {
  createContext,
  useContext,
  useReducer,
  useCallback,
  useRef,
} from 'react'

const ChatContext = createContext(null)

const INITIAL = {
  mensajes: [],
  sinExportar: false,
  generando: false,
  ollamaActivo: false,
  hayModelos: false,
  modelos: [],
  modeloActual: '',
}

function reducer(state, action) {
  switch (action.type) {
    case 'SET_OLLAMA':
      return { ...state, ollamaActivo: action.activo }
    case 'SET_MODELOS':
      return {
        ...state,
        modelos: action.modelos,
        hayModelos: action.modelos.length > 0,
        modeloActual:
          action.preferido && action.modelos.includes(action.preferido)
            ? action.preferido
            : (action.modelos[0] ?? ''),
      }
    case 'SET_MODELO':
      return { ...state, modeloActual: action.modelo }
    case 'ADD_USER_MSG':
      return {
        ...state,
        mensajes: [...state.mensajes, { role: 'user', content: action.texto }],
        sinExportar: true,
      }
    case 'ADD_ASSISTANT_MSG':
      return {
        ...state,
        mensajes: [...state.mensajes, { role: 'assistant', content: '' }],
      }
    case 'UPDATE_LAST_ASSISTANT':
      return {
        ...state,
        mensajes: state.mensajes.map((m, i) =>
          i === state.mensajes.length - 1 && m.role === 'assistant'
            ? { ...m, content: m.content + action.chunk }
            : m
        ),
        sinExportar: true,
      }
    case 'SET_ASSISTANT_ERROR':
      return {
        ...state,
        mensajes: state.mensajes.map((m, i) =>
          i === state.mensajes.length - 1 && m.role === 'assistant'
            ? { ...m, error: action.error }
            : m
        ),
      }
    case 'SET_GENERANDO':
      return { ...state, generando: action.valor }
    case 'VACIAR':
      return { ...state, mensajes: [], sinExportar: false, generando: false }
    case 'MARCAR_EXPORTADA':
      return { ...state, sinExportar: false }
    case 'RESTAURAR':
      return {
        ...state,
        mensajes: action.mensajes,
        sinExportar: action.sinExportar,
      }
    default:
      return state
  }
}

export function ChatProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, INITIAL)
  const controladorRef = useRef(null)

  return (
    <ChatContext.Provider value={{ state, dispatch, controladorRef }}>
      {children}
    </ChatContext.Provider>
  )
}

export function useChat() {
  const ctx = useContext(ChatContext)
  if (!ctx) throw new Error('useChat debe usarse dentro de ChatProvider')
  return ctx
}
```

> **Cambios clave vs vanilla:**
>
> - El objeto mutable `window.estado` se reemplaza por `useReducer` (inmutable, predecible)
> - El `AbortController` se guarda en `useRef` en vez de `estado.controlador`
> - Cada módulo accede al estado vía `useChat()` en vez de `window.estado`

---

## Paso 4 — Componente Sidebar

**Origen:** HTML de `<aside>` en ambos `.html` + `js/barra.js` → **Destino:** `src/components/Sidebar.jsx`

```jsx
// src/components/Sidebar.jsx
import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import OllamaStatus from './OllamaStatus'

export default function Sidebar({ ollamaActivo, onNuevaCharla }) {
  const [oculta, setOculta] = useState(
    () => sessionStorage.getItem('ollamaClient.barra') === 'oculta'
  )
  const location = useLocation()

  function toggle() {
    const nuevo = !oculta
    sessionStorage.setItem('ollamaClient.barra', nuevo ? 'oculta' : 'abierta')
    setOculta(nuevo)
  }

  return (
    <aside className={`barra${oculta ? ' oculta' : ''}`} id="barra">
      <div className="marca">
        <span className="marca-icono" aria-hidden="true">
          &gt;_
        </span>
        {!oculta && <span className="marca-nombre">Ollama Client</span>}
        <button
          type="button"
          className="btn-barra"
          aria-expanded={!oculta}
          aria-label={oculta ? 'Mostrar barra' : 'Ocultar barra'}
          onClick={toggle}
        >
          <i
            className={`bi bi-chevron-${oculta ? 'right' : 'left'}`}
            aria-hidden="true"
          />
        </button>
      </div>

      <button type="button" className="btn-nueva" onClick={onNuevaCharla}>
        {!oculta && <span>+ Nueva charla</span>}
      </button>

      <nav className="menu" aria-label="Principal">
        <Link
          to="/"
          className={`nav-item${location.pathname === '/' ? ' activo' : ''}`}
          aria-current={location.pathname === '/' ? 'page' : undefined}
        >
          <i className="bi bi-chat-dots" aria-hidden="true" />
          {!oculta && <span>Chat</span>}
        </Link>
      </nav>

      <div className="contenedor-charlas" aria-hidden="true">
        <div className="charlas-url" />
        <div className="charlas-url" />
        <div className="charlas-url" />
      </div>

      <div className="pie-barra">
        <Link
          to="/configuracion"
          className={`nav-item${location.pathname === '/configuracion' ? ' activo' : ''}`}
          aria-current={
            location.pathname === '/configuracion' ? 'page' : undefined
          }
        >
          <i className="bi bi-gear" aria-hidden="true" />
          {!oculta && <span>Configuración</span>}
        </Link>
        <OllamaStatus activo={ollamaActivo} oculta={oculta} />
      </div>
    </aside>
  )
}
```

> **Cambios clave vs vanilla:**
>
> - `barra.js` era imperativo (`classList.toggle`). Ahora es un `useState` → la clase se calcula en JSX.
> - Los `<a href="...">` se reemplazan por `<Link to="...">` de React Router (sin recarga de página).

---

## Paso 5 — Componente ModelSelector

**Origen:** `<select id="selector-modelo">` + lógica en `ui.js` → **Destino:** `src/components/ModelSelector.jsx`

```jsx
// src/components/ModelSelector.jsx
import { useChat } from '../contexts/ChatContext'

export default function ModelSelector() {
  const { state, dispatch } = useChat()
  const { modelos, modeloActual, generando, ollamaActivo, hayModelos } = state

  return (
    <label className="selector-wrap">
      <span className="visually-hidden">Modelo</span>
      <select
        className="form-select selector-modelo"
        disabled={generando || !ollamaActivo || !hayModelos}
        value={modeloActual}
        onChange={(e) =>
          dispatch({ type: 'SET_MODELO', modelo: e.target.value })
        }
      >
        {modelos.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
    </label>
  )
}
```

> **Cambio clave:** El `<select>` es controlado por React (`value` + `onChange`) en vez de poblar opciones manualmente.

---

## Paso 6 — Componentes de mensajes

**Origen:** `ui.js` → `crearMensaje()`, `llenarCuerpo()`, `pintarCharla()`, `actualizarUltimoAsistente()`

### 6.1 `UserMessage.jsx`

```jsx
export default function UserMessage({ content }) {
  return (
    <article className="msg msg-usuario">
      <div className="rol">Usuario</div>
      <p className="texto-usuario">{content}</p>
    </article>
  )
}
```

### 6.2 `AssistantMessage.jsx`

```jsx
import { useMarkdown } from '../hooks/useMarkdown'

export default function AssistantMessage({ content, error }) {
  const html = useMarkdown(content)

  return (
    <article className="msg msg-asistente">
      <div className="rol rol-asistente">Asistente</div>
      <div
        className="cuerpo-asistente"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {error && <p className="error-respuesta">{error}</p>}
    </article>
  )
}
```

### 6.3 `MessageList.jsx`

```jsx
import { useRef, useEffect } from 'react'
import { useChat } from '../contexts/ChatContext'
import UserMessage from './UserMessage'
import AssistantMessage from './AssistantMessage'

export default function MessageList() {
  const { state } = useChat()
  const contenedorRef = useRef(null)

  // Auto-scroll al final cuando llegan mensajes nuevos
  useEffect(() => {
    const el = contenedorRef.current
    if (!el) return
    const cercaDelFinal = el.scrollHeight - el.scrollTop - el.clientHeight < 120
    if (cercaDelFinal) el.scrollTop = el.scrollHeight
  }, [state.mensajes])

  function handleCopy(e) {
    const btn = e.target.closest('.btn-copiar')
    if (!btn) return
    const code =
      btn.dataset.code ??
      btn.closest('.bloque-codigo')?.querySelector('code')?.textContent ??
      ''
    const label = btn.querySelector('.btn-copiar-texto')
    navigator.clipboard.writeText(code).then(() => {
      if (label) {
        label.textContent = '¡Copiado!'
        setTimeout(() => {
          label.textContent = 'Copiar'
        }, 1500)
      }
    })
  }

  return (
    <section
      ref={contenedorRef}
      className="mensajes"
      aria-live="polite"
      aria-busy={state.generando}
      onClick={handleCopy}
    >
      {state.mensajes.map((msg, i) =>
        msg.role === 'user' ? (
          <UserMessage key={i} content={msg.content} />
        ) : (
          <AssistantMessage key={i} content={msg.content} error={msg.error} />
        )
      )}
    </section>
  )
}
```

> **Cambios clave vs vanilla:**
>
> - `pintarCharla()` reconstruía todo el DOM con `replaceChildren()`. En React, cambiar `state.mensajes` causa un re-render automático.
> - `actualizarUltimoAsistente()` (optimización de repintado parcial) ya no es necesario: React reconcilia solo lo que cambia.
> - El throttle de 80 ms de `programarPintado()` puede replicarse con `requestAnimationFrame` si es necesario, pero React 19 ya agrupa updates automáticamente.

---

## Paso 7 — Componente Composer

**Origen:** `<form id="form-mensaje">` + lógica en `chat.js` → **Destino:** `src/components/Composer.jsx`

```jsx
import { useState, useRef } from 'react'
import { useChat } from '../contexts/ChatContext'
import { enviarChat } from '../services/api'

export default function Composer({ ajustes }) {
  const [texto, setTexto] = useState('')
  const textareaRef = useRef(null)
  const { state, dispatch, controladorRef } = useChat()

  const puedeEnviar = state.ollamaActivo && state.hayModelos && !state.generando

  async function enviar() {
    if (!puedeEnviar || texto.trim() === '') return

    const textoLimpio = texto
    setTexto('')

    dispatch({ type: 'ADD_USER_MSG', texto: textoLimpio })
    dispatch({ type: 'ADD_ASSISTANT_MSG' })
    dispatch({ type: 'SET_GENERANDO', valor: true })

    const controller = new AbortController()
    controladorRef.current = controller

    // Armar petición (equivalente a armarPeticion() de chat.js)
    const mensajesParaApi = [
      ...state.mensajes,
      { role: 'user', content: textoLimpio },
    ]
      .filter((m) => typeof m.content === 'string' && m.content.trim() !== '')
      .map((m) => ({ role: m.role, content: m.content }))

    const peticion = {
      model: state.modeloActual,
      messages: mensajesParaApi,
    }
    if (ajustes.system?.trim()) peticion.system = ajustes.system
    const options = {}
    if (ajustes.temperature !== null) options.temperature = ajustes.temperature
    if (ajustes.num_ctx !== null) options.num_ctx = ajustes.num_ctx
    if (Object.keys(options).length) peticion.options = options

    try {
      const resp = await enviarChat(peticion, controller.signal)
      if (!resp.ok || !resp.body) {
        let datos = {}
        try {
          datos = await resp.json()
        } catch {
          datos = {}
        }
        dispatch({
          type: 'SET_ASSISTANT_ERROR',
          error:
            typeof datos.error === 'string'
              ? datos.error
              : 'No se pudo obtener la respuesta.',
        })
        return
      }

      // Leer streaming NDJSON
      const reader = resp.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lineas = buffer.split(/\r?\n/)
        buffer = lineas.pop() ?? ''

        for (const linea of lineas) {
          const txt = linea.trim()
          if (!txt) continue
          let obj
          try {
            obj = JSON.parse(txt)
          } catch {
            continue
          }
          if (typeof obj.error === 'string' && obj.error) {
            dispatch({ type: 'SET_ASSISTANT_ERROR', error: obj.error })
            continue
          }
          const chunk = obj.message?.content ?? ''
          if (chunk) {
            dispatch({ type: 'UPDATE_LAST_ASSISTANT', chunk })
          }
        }
      }
    } catch (error) {
      if (error?.name === 'AbortError') return
      dispatch({
        type: 'SET_ASSISTANT_ERROR',
        error: 'Se cortó la conexión con Ollama.',
      })
    } finally {
      dispatch({ type: 'SET_GENERANDO', valor: false })
      controladorRef.current = null
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault()
      enviar()
    }
  }

  function detener() {
    controladorRef.current?.abort()
  }

  return (
    <form
      className="composer"
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault()
        enviar()
      }}
    >
      <textarea
        ref={textareaRef}
        rows={1}
        placeholder="Escribe un mensaje..."
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value)
          e.target.style.height = 'auto'
          e.target.style.height = Math.min(e.target.scrollHeight, 160) + 'px'
        }}
        onKeyDown={handleKeyDown}
      />
      {state.generando ? (
        <button
          type="button"
          className="btn-circular btn-detener"
          aria-label="Detener"
          onClick={detener}
        >
          <i className="bi bi-stop-fill" aria-hidden="true" />
        </button>
      ) : (
        <button
          type="submit"
          className="btn-circular btn-enviar"
          aria-label="Enviar"
          disabled={!puedeEnviar || texto.trim() === ''}
        >
          <i className="bi bi-send" aria-hidden="true" />
        </button>
      )}
    </form>
  )
}
```

> **Cambios clave vs vanilla:**
>
> - `textarea` es controlado (`value={texto}` + `onChange`)
> - El toggle enviar/detener se resuelve con `{state.generando ? ... : ...}` en vez de `classList.toggle("d-none")`
> - El streaming NDJSON funciona igual, pero despacha acciones al reducer en vez de mutar `asistente.content`

---

## Paso 8 — Componente ExportModal

**Origen:** `js/export.js` + modals en HTML → **Destino:** `src/components/ExportModal.jsx`

```jsx
import { useState } from 'react'
import { useChat } from '../contexts/ChatContext'
import { exportarCharla as exportarAPI } from '../services/api'

export default function ExportButton() {
  const { state, dispatch } = useChat()
  const [modalAbierto, setModalAbierto] = useState(false)
  const [ruta, setRuta] = useState('')
  const [error, setError] = useState('')

  const hayTexto = state.mensajes.some(
    (m) =>
      (m.role === 'user' || m.role === 'assistant') &&
      typeof m.content === 'string' &&
      m.content.trim() !== ''
  )

  async function exportar() {
    setError('')
    try {
      const datos = await exportarAPI(state.mensajes)
      setRuta(datos.ruta ?? '')
      dispatch({ type: 'MARCAR_EXPORTADA' })
      setModalAbierto(true)
    } catch (err) {
      setError(err.message)
    }
  }

  async function copiarRuta() {
    try {
      await navigator.clipboard.writeText(ruta)
    } catch {
      // fallback
    }
  }

  return (
    <>
      <button
        type="button"
        className="btn-exportar"
        disabled={!hayTexto}
        onClick={exportar}
      >
        <i className="bi bi-download" aria-hidden="true" /> Exportar
      </button>

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      {modalAbierto && (
        <div className="modal show d-block" tabIndex={-1}>
          <div className="modal-dialog">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">Charla exportada</h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setModalAbierto(false)}
                />
              </div>
              <div className="modal-body">
                <p className="mb-2">Se guardó en:</p>
                <input
                  type="text"
                  className="form-control"
                  value={ruta}
                  readOnly
                />
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={copiarRuta}
                >
                  Copiar ruta
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setModalAbierto(false)}
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
```

> **Cambio clave:** El modal Bootstrap JS imperativo (`new bootstrap.Modal(...)` + `.show()`) se reemplaza por estado booleano + renderizado condicional.

---

## Paso 9 — Página de Configuración

**Origen:** `configuracion.html` + `js/config.js` → **Destino:** `src/pages/ConfigPage.jsx`

```jsx
import { useState, useEffect } from 'react'
import { Link } from 'react-router'
import {
  obtenerPs,
  SYSTEM_POR_DEFECTO,
  normalizarSystem,
} from '../services/api'

const CLAVE_AJUSTES = 'ollamaClient.ajustes'
const CONTEXTOS = [256, 512, 1024, 2048, 4096, 8192, 16384, 32768]

function leerAjustesStorage() {
  try {
    const datos = JSON.parse(sessionStorage.getItem(CLAVE_AJUSTES))
    if (!datos || typeof datos !== 'object')
      return { system: SYSTEM_POR_DEFECTO, temperature: null, num_ctx: null }
    return {
      system: normalizarSystem(datos.system),
      temperature:
        typeof datos.temperature === 'number' ? datos.temperature : null,
      num_ctx: typeof datos.num_ctx === 'number' ? datos.num_ctx : null,
    }
  } catch {
    return { system: SYSTEM_POR_DEFECTO, temperature: null, num_ctx: null }
  }
}

export default function ConfigPage() {
  const guardados = leerAjustesStorage()
  const [system, setSystem] = useState(guardados.system)
  const [temperature, setTemperature] = useState(
    guardados.temperature === null ? '' : String(guardados.temperature)
  )
  const [numCtx, setNumCtx] = useState(
    guardados.num_ctx === null ? '' : String(guardados.num_ctx)
  )
  const [aviso, setAviso] = useState('')
  const [errTemp, setErrTemp] = useState('')
  const [modelos, setModelos] = useState([])
  const [errorPs, setErrorPs] = useState('')

  useEffect(() => {
    obtenerPs()
      .then(setModelos)
      .catch((e) => setErrorPs(e.message))
  }, [])

  function guardar(e) {
    e.preventDefault()
    setAviso('')

    // Validar temperature
    const tLimpio = temperature.trim().replace(',', '.')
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

    const cValor = numCtx === '' ? null : Number(numCtx)
    sessionStorage.setItem(
      CLAVE_AJUSTES,
      JSON.stringify({
        system,
        temperature: tValor,
        num_ctx: cValor,
      })
    )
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
            value={system}
            onChange={(e) => {
              setSystem(e.target.value)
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
                value={temperature}
                onChange={(e) => {
                  setTemperature(e.target.value)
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
                value={numCtx}
                onChange={(e) => {
                  setNumCtx(e.target.value)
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

      {/* Tabla de modelos en memoria — equivale a pintarPs() de config.js */}
      <section className="tarjeta">
        <div className="tarjeta-cabecera">
          <h2 className="tarjeta-titulo">Modelos en memoria</h2>
          <button
            type="button"
            className="btn-exportar"
            onClick={() => {
              setErrorPs('')
              obtenerPs()
                .then(setModelos)
                .catch((e) => setErrorPs(e.message))
            }}
          >
            <i className="bi bi-arrow-clockwise" aria-hidden="true" />{' '}
            Actualizar
          </button>
        </div>
        {errorPs && <p className="error-ps">{errorPs}</p>}
        {!errorPs && modelos.length === 0 && (
          <p className="vacio-ps">No hay modelos cargados en memoria.</p>
        )}
        {modelos.length > 0 && (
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

// Funciones auxiliares (copiadas tal cual de config.js)
function formatoTamano(bytes) {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes)) return ''
  const unidades = ['B', 'KB', 'MB', 'GB', 'TB']
  let valor = bytes,
    i = 0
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
```

> **Cambios clave vs vanilla:**
>
> - El formulario es controlado con `useState` en vez de leer `DOM.value` en submit
> - La tabla se renderiza declarativamente desde un array de modelos
> - `<a href="index.html">` → `<Link to="/">`

---

## Paso 10 — Enrutamiento con React Router

**Origen:** dos archivos HTML separados con recarga completa

```jsx
// src/App.jsx
import { BrowserRouter, Routes, Route } from 'react-router'
import { ChatProvider } from './contexts/ChatContext'
import ChatPage from './pages/ChatPage'
import ConfigPage from './pages/ConfigPage'

export default function App() {
  return (
    <BrowserRouter>
      <ChatProvider>
        <Routes>
          <Route path="/" element={<ChatPage />} />
          <Route path="/configuracion" element={<ConfigPage />} />
        </Routes>
      </ChatProvider>
    </BrowserRouter>
  )
}
```

```jsx
// src/pages/ChatPage.jsx
import { useEffect } from 'react'
import { useChat } from '../contexts/ChatContext'
import { obtenerEstado, obtenerModelos } from '../services/api'
import Sidebar from '../components/Sidebar'
import ModelSelector from '../components/ModelSelector'
import MessageList from '../components/MessageList'
import Composer from '../components/Composer'
import ExportButton from '../components/ExportModal'

export default function ChatPage() {
  const { state, dispatch } = useChat()

  useEffect(() => {
    async function cargar() {
      try {
        const datos = await obtenerEstado()
        const activo = datos.ollama === 'activo' || datos.ollama === 'iniciado'
        dispatch({ type: 'SET_OLLAMA', activo })
        if (!activo) return

        const modelos = await obtenerModelos()
        const nombres = modelos
          .map((m) => m?.name || m?.model || '')
          .filter(Boolean)
        dispatch({ type: 'SET_MODELOS', modelos: nombres, preferido: '' })
      } catch {
        dispatch({ type: 'SET_OLLAMA', activo: false })
      }
    }
    cargar()
  }, [dispatch])

  return (
    <div className="app">
      <Sidebar
        ollamaActivo={state.ollamaActivo}
        onNuevaCharla={() => dispatch({ type: 'VACIAR' })}
      />
      <main className="panel">
        <header className="barra-superior">
          <ModelSelector />
          <ExportButton />
        </header>

        {!state.ollamaActivo && (
          <div className="aviso aviso-error">
            <p>Ollama no responde. Inícialo y vuelve a intentar.</p>
          </div>
        )}

        <MessageList />
        <Composer
          ajustes={{ system: null, temperature: null, num_ctx: null }}
        />
      </main>
    </div>
  )
}
```

> **Cambio clave:** La navegación entre Chat y Configuración es instantánea (SPA) en vez de recargar la página entera.

---

## Paso 11 — Estilos CSS

1. **Copiar** `legacy/front-vanilla/css/app.css` a `frontend/src/styles/app.css`
2. **Ajustar las rutas de fuentes** de `url("../fonts/...")` a `url("../assets/fonts/...")`
3. **Importar** en `main.jsx`:

```jsx
// src/main.jsx
import 'bootstrap/dist/css/bootstrap.min.css'
import 'bootstrap-icons/font/bootstrap-icons.min.css'
import 'highlight.js/styles/github-dark.min.css'
import './styles/app.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
)
```

> **Cambio clave:** Las librerías CSS ya no se archivos vendored en `lib/`; se importan desde `node_modules` vía bundler.

---

## Paso 12 — Build y verificación final

```bash
cd frontend

# Desarrollo
pnpm dev

# Build de producción (genera en app/OllamaClient/wwwroot)
pnpm build

# Preview del build
pnpm preview
```

### Checklist de verificación

- [ ] El chat envía mensajes y recibe streaming correctamente
- [ ] El botón "Detener" aborta la generación
- [ ] El selector de modelo se puebla al detectar Ollama activo
- [ ] El aviso de Ollama inactivo se muestra cuando no responde
- [ ] "Nueva charla" vacía los mensajes (con modal de descarte si hay charla sin exportar)
- [ ] "Exportar" guarda el archivo y muestra la ruta
- [ ] La barra lateral se colapsa/expande y persiste en `sessionStorage`
- [ ] La página de Configuración guarda system prompt, temperature y num_ctx
- [ ] La tabla "Modelos en memoria" carga y se actualiza
- [ ] La navegación Chat ↔ Configuración no recarga la página
- [ ] Los bloques de código tienen syntax highlighting y botón "Copiar"
- [ ] Los estilos (tema oscuro verde) se ven idénticos al vanilla

---

## Diagrama de componentes final

```mermaid
graph TD
    App["App.jsx"]
    App --> BrowserRouter
    BrowserRouter --> ChatProvider["ChatProvider (Context)"]
    ChatProvider --> Routes

    Routes --> ChatPage["ChatPage"]
    Routes --> ConfigPage["ConfigPage"]

    ChatPage --> Sidebar
    ChatPage --> ModelSelector
    ChatPage --> MessageList
    ChatPage --> Composer
    ChatPage --> ExportButton["ExportButton / Modal"]

    Sidebar --> OllamaStatus
    Sidebar --> Link_Chat["Link → /"]
    Sidebar --> Link_Config["Link → /configuracion"]

    MessageList --> UserMessage["UserMessage (×N)"]
    MessageList --> AssistantMessage["AssistantMessage (×N)"]

    AssistantMessage --> useMarkdown["useMarkdown hook"]

    ConfigPage --> RunningModelsTable["RunningModelsTable"]

    subgraph services["services/api.js"]
        obtenerEstado
        obtenerModelos
        obtenerPs
        enviarChat
        exportarCharla
    end

    Composer --> enviarChat
    ChatPage --> obtenerEstado
    ChatPage --> obtenerModelos
    ConfigPage --> obtenerPs
    ExportButton --> exportarCharla
```
