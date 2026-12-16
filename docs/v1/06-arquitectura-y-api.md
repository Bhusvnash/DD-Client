# 06 · Arquitectura y API interna

## Vista general

```
Navegador (React 19 + Vite, una sola aplicación)
   ├─ /                  chat
   └─ /configuracion     system prompt, parámetros, ollama ps
        │  http://127.0.0.1:5750   aplicación publicada
        │  http://127.0.0.1:5173   desarrollo (Vite hace de proxy hacia 5750)
        ▼
Servidor local (C# · ASP.NET Core Minimal API)
   ├─ sirve el build de la SPA (wwwroot)
   ├─ proxy de streaming hacia Ollama
   ├─ proxy de modelos en ejecución (RF-12)
   ├─ lanzador de Ollama (RF-10)
   └─ exportador de .md (RF-09)
        │  http://127.0.0.1:11434
        ▼
Ollama (servicio local)
```

- El **historial de la charla vive en el estado de React** (memoria de la pestaña). El servidor no guarda estado.
- System prompt y parámetros viven en `sessionStorage` y los lee el chat en cada envío (RF-05, RF-06).
- Cambiar de chat a Configuración es un cambio de ruta: no recarga la página, así que la charla no se copia a `sessionStorage`.
- La aplicación envía el historial completo en cada petición a `/api/chat` y también en `/api/exportar`.
- El front anterior (HTML + Bootstrap + JavaScript vanilla) queda en `legacy/front-vanilla/` como referencia. No lo sirve el servidor.

## Endpoints internos

Los errores siempre devuelven JSON `{ "error": "mensaje en español" }`.

| Método | Ruta            | Descripción                                                |
| ------ | --------------- | ---------------------------------------------------------- |
| GET    | `/api/estado`   | Comprueba Ollama; si está caído, intenta iniciarlo (RF-10) |
| GET    | `/api/modelos`  | Lista los modelos instalados (RF-01)                       |
| GET    | `/api/ps`       | Lista los modelos cargados en memoria (RF-12)              |
| POST   | `/api/chat`     | Chat con streaming NDJSON (RF-02 a RF-06)                  |
| POST   | `/api/exportar` | Guarda la charla como `.md` (RF-09)                        |

### `GET /api/estado`

Siempre responde **200**. Es una consulta de estado, no un fallo del servidor: Ollama inactivo no cambia el código HTTP.

Cuerpo: `EstadoOllama` (`Models/EstadoOllama.cs`).

```json
{ "ollama": "activo", "version": "x.y.z", "detalle": null }
```

`ollama` puede ser `activo` (ya corría), `iniciado` (lo arrancó el cliente) o `inactivo` (no se logró; `detalle` explica qué pasó). Los tres casos son 200. Ejemplo con Ollama inactivo:

```json
{ "ollama": "inactivo", "version": null, "detalle": "No se pudo iniciar Ollama." }
```

### `GET /api/modelos`

Reenvía `GET /api/tags` de Ollama y responde un arreglo de `Modelo` (`Models/RespuestaTags.cs`). Ollama envía `{ "models": [ ... ] }`; este endpoint devuelve solo la lista. Las propiedades nulas no se serializan.

```json
[
  {
    "name": "qwen2.5:1.5b",
    "model": "qwen2.5:1.5b",
    "modified_at": "2026-11-15T21:40:00Z",
    "size": 986062176,
    "digest": "sha256:0a8c266910232fd3291e71e5ba1e058cc5af9d411192cf88b6d30e92b6e73163",
    "details": {
      "parent_model": "",
      "format": "gguf",
      "family": "qwen2",
      "families": ["qwen2"],
      "parameter_size": "1.5B",
      "quantization_level": "Q4_K_M",
      "context_length": 32768,
      "embedding_length": 1536
    },
    "capabilities": ["completion"]
  }
]
```

### `GET /api/ps`

Reenvía `GET /api/ps` de Ollama (lo que muestra `ollama ps`) y responde el mismo arreglo de `Modelo`. En un modelo cargado suelen venir `expires_at`, `size_vram` y `context_length`; `modified_at` puede no venir y entonces no aparece.

```json
[
  {
    "name": "qwen2.5:1.5b",
    "model": "qwen2.5:1.5b",
    "size": 986062176,
    "digest": "sha256:0a8c266910232fd3291e71e5ba1e058cc5af9d411192cf88b6d30e92b6e73163",
    "details": {
      "parent_model": "",
      "format": "gguf",
      "family": "qwen2",
      "families": ["qwen2"],
      "parameter_size": "1.5B",
      "quantization_level": "Q4_K_M",
      "context_length": 32768,
      "embedding_length": 1536
    },
    "capabilities": ["completion"],
    "expires_at": "2026-11-15T21:40:00Z",
    "size_vram": 986062176,
    "context_length": 4096
  }
]
```

La pantalla **Configuración** (`/configuracion`) presenta nombre, tamaño, VRAM, contexto y expiración. `size_vram` y `context_length` pueden no venir; en ese caso la celda queda vacía. Lista vacía → el texto de RF-12 CA3.

### `POST /api/chat`

Petición: `PeticionChat` (`Models/PeticionChat.cs`). `temperature` y `num_ctx` se omiten si vienen vacíos.

```json
{
  "model": "nombre:tag",
  "system": "texto opcional",
  "messages": [{ "role": "user", "content": "..." }],
  "options": { "temperature": 0.7, "num_ctx": 4096 }
}
```

- `system` vacío u omitido → no se envía mensaje `system`.
- `options` solo incluye las claves que el usuario llenó (RF-06 CA2).
- El servidor arma la petición a Ollama: `messages` = `[system] + messages`, `stream: true`.

Respuesta: `Content-Type: application/x-ndjson`, reenviada tal cual desde Ollama, línea por línea. Cada línea:

```json
{ "message": { "role": "assistant", "content": "trozo" }, "done": false }
```

- La última línea trae `"done": true`.
- Si Ollama emite una línea `{ "error": "..." }` a mitad de stream, la aplicación la muestra (RF-02 CA5).
- **Cancelación (RF-04):** la aplicación aborta el `fetch` con `AbortController`; el servidor pasa `HttpContext.RequestAborted` a la llamada hacia Ollama, de modo que cerrar la conexión detiene la generación.

### `POST /api/exportar`

Petición:

```json
{
  "messages": [
    { "role": "user", "content": "..." },
    { "role": "assistant", "content": "..." }
  ]
}
```

Respuesta 200:

```json
{
  "ruta": "/home/usuario/Documents/ollamaClient/2026-11-14_19-30-12.md",
  "archivo": "2026-11-14_19-30-12.md",
  "bytes": 1234
}
```

Errores: 400, 413 y 500 según `05-especificacion-exportacion.md`.

## Llamadas a Ollama

| Uso                            | Llamada                                  |
| ------------------------------ | ---------------------------------------- |
| Comprobar que responde         | `GET http://127.0.0.1:11434/api/version` |
| Listar modelos                 | `GET /api/tags`                          |
| Modelos cargados (`ollama ps`) | `GET /api/ps`                            |
| Chat con streaming             | `POST /api/chat` con `"stream": true`    |

La URL base de Ollama es una constante de configuración (`appsettings.json`), por defecto `http://127.0.0.1:11434`.

## Componentes del servidor

| Pieza                 | Responsabilidad                                                                         |
| --------------------- | --------------------------------------------------------------------------------------- |
| `OllamaLauncher`      | Comprueba y arranca Ollama según el SO (RF-10)                                          |
| `OllamaApi`           | `HttpClient` hacia Ollama: versión, modelos, modelos en ejecución, stream de chat       |
| `Exportacion`         | Resuelve carpeta, arma el contenido, balancea cercas de código, guarda de forma atómica |
| `Endpoints/`          | Mapas de `/api/estado`, `/api/modelos`, `/api/ps`, `/api/chat` y `/api/exportar`        |
| `HostGuardMiddleware` | Rechaza peticiones con `Host` no permitido (RNF-01)                                     |
| `Program.cs`          | Configuración, registro de endpoints, archivos estáticos                                |
| `frontend/`           | SPA en React. Vite escribe el build en `app/OllamaClient/wwwroot`                       |

El tipo se llama `OllamaApi`, no `OllamaClient`. El proyecto y el espacio de nombres raíz ya se llaman `OllamaClient`; un tipo con ese mismo nombre produce **CS0118** (`'OllamaClient' is a namespace but is used like a type`).

## Estructura actual del repositorio

Árbol del código que existe hoy. No incluye `bin/`, `obj/` ni `node_modules/`. `wwwroot` es salida de `npm run build` (`emptyOutDir: true` en `frontend/vite.config.js`).

```
ollama-client/
├─ OllamaClient.slnx
├─ .gitignore
├─ app/
│  └─ OllamaClient/
│     ├─ OllamaClient.csproj          net10.0
│     ├─ Program.cs
│     ├─ appsettings.json
│     ├─ appsettings.Development.json
│     ├─ Properties/launchSettings.json
│     ├─ Endpoints/
│     │  ├─ OllamaEndpoints.cs        /api/estado, /api/modelos, /api/ps, /api/chat
│     │  └─ ExportacionEndpoints.cs   /api/exportar
│     ├─ Middleware/HostGuardMiddleware.cs
│     ├─ Models/
│     │  ├─ EstadoOllama.cs
│     │  ├─ PeticionChat.cs
│     │  ├─ PeticionExportar.cs
│     │  └─ RespuestaTags.cs
│     ├─ Services/
│     │  ├─ OllamaApi.cs
│     │  ├─ OllamaOptions.cs
│     │  └─ Exportacion.cs
│     └─ wwwroot/                     build de Vite (no se edita a mano)
│        ├─ index.html
│        ├─ favicon.svg
│        ├─ icons.svg
│        └─ assets/
├─ frontend/                          React 19 + Vite 8
│  ├─ index.html                      único HTML; el resto son rutas de la SPA
│  ├─ package.json
│  ├─ package-lock.json
│  ├─ vite.config.js                  outDir → ../app/OllamaClient/wwwroot
│  ├─ eslint.config.js
│  ├─ public/                         favicon.svg, icons.svg
│  └─ src/
│     ├─ main.jsx
│     ├─ App.jsx
│     ├─ assets/
│     ├─ pages/                       pantallas (aún vacía)
│     ├─ modules/                     componentes (aún vacía)
│     ├─ services/                    llamadas a /api/* (aún vacía)
│     └─ utils/                       markdown, NDJSON (aún vacía)
├─ legacy/
│  └─ front-vanilla/                  front anterior, fuera del build
│     ├─ index.html
│     ├─ configuracion.html
│     ├─ css/app.css
│     ├─ js/                          api, barra, chat, config, export, markdown, ui
│     ├─ fonts/
│     └─ lib/                         bootstrap, bootstrap-icons, marked, dompurify, highlight
├─ docs/
│  ├─ Vistas/                         configuracion.png, index.png
│  └─ *.md
└─ dist/
   ├─ win-x64/
   └─ linux-x64/
```

`OllamaLauncher` (RF-10) todavía no está en `Services/`. El andamiaje de React existe; las pantallas del chat aún no están portadas (`App.jsx` es el arranque de Vite).

## Cómo crece `frontend/src`

El front deja de ser dos HTML sueltos. Cada pantalla nueva es una ruta y el estado de la charla se queda en la misma aplicación.

```
frontend/src/
├─ main.jsx
├─ App.jsx              rutas /  y  /configuracion
├─ pages/               Chat, Configuracion
├─ modules/             mensaje, selector de modelo, barra, modales
├─ services/            fetch a /api/estado, /api/modelos, /api/ps, /api/chat, /api/exportar
└─ utils/               lectura NDJSON y render de markdown
```

## Estado en la aplicación

El estado de la charla vive en React, por encima del router, para que `/` y `/configuracion` compartan la misma charla:

```js
{
  mensajes: [],      // { role: 'user' | 'assistant', content: string }
  generando: false,
  controlador: null, // AbortController de la respuesta en curso
  sinExportar: false // true si hay cambios desde la última exportación (RF-11)
}
```

`sessionStorage` (misma pestaña; el servidor no lo ve):

| Clave                  | Contenido                                                                                                | Duración                                                       |
| ---------------------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `ollamaClient.ajustes` | `{ "system": "", "temperature": null, "num_ctx": null }`. `null` = campo vacío, no se envía (RF-06 CA2). | Hasta cerrar la pestaña. Sobrevive a recargar y a cambiar de ruta. |

No hay clave `ollamaClient.charla`. En el front vanilla hacía falta un snapshot porque abrir `configuracion.html` recargaba el documento. En la SPA esa navegación no descarga la memoria (RF-05 CA6).

## Piezas de frontend

| Pieza        | Uso                                                                                          |
| ------------ | -------------------------------------------------------------------------------------------- |
| React 19     | Componentes y estado compartido. El proyecto crece por rutas y módulos, no por páginas HTML |
| Vite 8       | Servidor de desarrollo con proxy y build estático hacia `wwwroot`                            |
| marked       | Markdown → HTML (dependencia de npm, aún por añadir)                                         |
| DOMPurify    | Sanitizar el HTML antes de insertarlo (RNF-05)                                               |
| highlight.js | Resaltado de sintaxis en bloques de código                                                   |

En tiempo de ejecución no hay CDN: Vite mete esas librerías en el build (RNF-04). Node.js solo hace falta para desarrollar y para `npm run build` antes de publicar. El zip del usuario no incluye Node.

Los modales son componentes de React. El JavaScript de Bootstrap toca el DOM por su cuenta y choca con el render de React; no se usa `bootstrap.Modal`.
