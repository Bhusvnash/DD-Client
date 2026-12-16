# 03 · Arquitectura, contratos API y pruebas v2

## 1. Cambios de arquitectura en el backend (`app/OllamaClient/`)

| Componente | Cambio | Detalle |
| --- | --- | --- |
| `Middleware/HostGuardMiddleware.cs` | Implementar y registrar | Bloquea con `403` JSON cualquier petición cuyo encabezado `Host` no sea `127.0.0.1:5750` o `localhost:5750` (comparación case-insensitive). Protege `PUT /api/configuracion` y rutas `/api/*` contra DNS rebinding. |
| `Services/ConfiguracionLocal.cs` *(nuevo)* | Persistencia de `config.json` | Lee y escribe atómicamente (`.tmp` + `File.Move(..., overwrite: true)`) con `SemaphoreSlim(1, 1)` en `%LOCALAPPDATA%\ollamaClient\config.json` (Win) o `~/.local/share/ollamaClient/config.json` (Linux). Si no existe el archivo, usa `Ollama:BaseUrl` de `IConfiguration` (`appsettings.json` / env `Ollama__BaseUrl`). |
| `Services/OllamaApi.cs` | URL dinámica y nuevos métodos | Construye URLs absolutas por petición usando `ConfiguracionLocal.ObtenerUrlBase()` (sin recrear `HttpClient`). Añade `ObtenerDetalleModeloAsync` (`POST /api/show`) y `DetenerModeloAsync` (`POST /api/generate` con `keep_alive: 0`). Añade `KeepAlive` a `PeticionChatOllama`. Unifica `tags` y `ps` en un método común. |
| `Services/RecursosSistema.cs` *(nuevo)* | CPU y RAM del equipo | En Linux lee `/proc/meminfo` y toma dos muestras de `/proc/stat` separadas ~150 ms. En Windows usa P/Invoke `GlobalMemoryStatusEx` (RAM) y `GetSystemTimes` con ~150 ms entre muestras (CPU). Sin dependencias externas ni de GPU. |
| `Services/Exportacion.cs` | ID por fecha, slug, listado y parser `.md` | Balanceo de cercas por estado (`FIX-07`), generación de ID `yyyy-MM-dd_HH-mm-ss`, slug seguro del título, guardado/renombrado atómico por ID, listado de `.md` y parser `.md` → turnos `user`/`assistant`. |
| `Endpoints/` y `Program.cs` | Nuevas rutas y fallbacks | Registra `ConfiguracionEndpoints`, `RecursosEndpoints` y rutas nuevas en `OllamaEndpoints`/`ExportacionEndpoints`. Añade `ContentRootPath` con `AppContext.BaseDirectory`, `MapFallback("/api/{**ruta}", ...)` (`404` JSON) y `MapFallbackToFile("index.html")`. |

---

## 2. Contratos de la API interna (`/api/*`)

Todos los errores devuelven JSON `{ "error": "mensaje en español" }` con el código HTTP correspondiente.

### `GET /api/estado`
Siempre responde `200`.

```json
{
  "ollama": "activo",
  "version": "0.x.y",
  "baseUrl": "http://127.0.0.1:11434",
  "detalle": null
}
```
- `ollama`: `"activo"` o `"inactivo"` (ya no existe `"iniciado"`).

### `GET /api/configuracion` y `PUT /api/configuracion`
Consulta o actualiza la URL de Ollama persistida en `config.json`.

- **Request `PUT`:**
```json
{ "ollamaBaseUrl": "http://127.0.0.1:11434" }
```
- **Response `200` (`GET` y `PUT`):**
```json
{ "ollamaBaseUrl": "http://127.0.0.1:11434" }
```
- **Validaciones `PUT`:** debe ser URI absoluta con esquema `http` o `https` (sin espacios ni texto vacío); si falla responde `400`. Se normaliza sin barra final (`TrimEnd('/')`).

### `GET /api/modelos` y `GET /api/ps`
Sin cambios en contrato respecto a v1 (arreglo de `Modelo`, o `502`/`504` con `{ "error": "..." }`).

### `GET /api/modelos/detalle?nombre=<modelo>`
Se usa query param `nombre` porque los nombres de modelo contienen `:` o `/` (ej. `qwen2.5:7b`, `hf.co/user/repo:q4`). Internamente llama a `POST /api/show` de Ollama con `{ "model": "<nombre>" }`.

- **Response `200`:**
```json
{
  "nombre": "qwen2.5:7b",
  "familia": "qwen2",
  "familias": ["qwen2"],
  "tamanoParametros": "7.6B",
  "cuantizacion": "Q4_K_M",
  "formato": "gguf",
  "contextLength": 32768,
  "capabilities": ["completion"],
  "parametros": "temperature 0.7\n..."
}
```
- **Errores:** `400` si falta `nombre`; `404` si Ollama responde 404 para ese modelo; `502`/`504` si Ollama falla o tarda.

### `POST /api/modelos/detener`
Descarga un modelo de la memoria enviando `keep_alive: 0` a `POST /api/generate` de Ollama.

- **Request:** `{ "model": "qwen2.5:7b" }`
- **Response `200`:** `{ "detenido": true, "model": "qwen2.5:7b" }`
- **Errores:** `400` si `model` viene vacío; `502`/`504` si Ollama no responde.

### `GET /api/recursos`
Devuelve uso actual de CPU y RAM del equipo.

- **Response `200`:**
```json
{
  "cpuPorcentaje": 24.5,
  "ramUsadaBytes": 8589934592,
  "ramTotalBytes": 17179869184,
  "ramPorcentaje": 50.0
}
```
- **Errores:** `500` con `{ "error": "..." }` si no se pudieron leer métricas del sistema.

### `POST /api/chat`
Se añade `keep_alive` opcional al cuerpo enviado por el navegador y reenviado a Ollama.

- **Request:**
```json
{
  "model": "qwen2.5:7b",
  "system": "texto opcional",
  "messages": [{ "role": "user", "content": "..." }],
  "options": { "temperature": 0.7, "num_ctx": 4096 },
  "keep_alive": "10m"
}
```
- Si el JSON del cuerpo viene malformado (`JsonException`), responde `400` con `{ "error": "El cuerpo de la petición no es válido." }`.
- Si Ollama responde `4xx`/`5xx`, se intenta leer `{ "error": "..." }` del cuerpo de Ollama y se devuelve en `{ "error": "..." }` con `502`.
- El stream NDJSON sigue copiándose línea a línea, incluyendo la línea final de Ollama (`done: true`, `total_duration`).

### `POST /api/exportar`
Guarda una charla nueva o actualiza/renombra una existente usando la fecha inicial como `id`.

- **Request:**
```json
{
  "id": "2026-12-16_14-05-30",
  "titulo": "Guía LINQ en C#",
  "messages": [
    { "role": "user", "content": "..." },
    { "role": "assistant", "content": "..." }
  ]
}
```
  - `id` es opcional (`null`/omitido = charla nueva). Si viene presente, debe cumplir `^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}(?:-\d+)?$` (si no, `400`).
  - `titulo` es obligatorio y no puede quedar vacío tras limpiar espacios (si falta, `400`).
- **Response `200`:**
```json
{
  "id": "2026-12-16_14-05-30",
  "titulo": "Guía LINQ en C#",
  "archivo": "2026-12-16_14-05-30_guia-linq-en-c.md",
  "ruta": "C:\\Users\\...\\Documents\\ollamaClient\\2026-12-16_14-05-30_guia-linq-en-c.md",
  "bytes": 1234
}
```

### `GET /api/charlas`
Lista los archivos `.md` en `<Documentos>/ollamaClient/` que coincidan con el patrón de ID (`v1` y `v2`).

- **Response `200`:**
```json
[
  {
    "id": "2026-12-16_14-05-30",
    "archivo": "2026-12-16_14-05-30_guia-linq-en-c.md",
    "titulo": "guia-linq-en-c",
    "fechaModificacion": "2026-12-16T14:10:00-05:00",
    "bytes": 1234
  }
]
```

### `GET /api/charlas/{id}`
Carga y parsea la charla identificada por `id`.

- **Validación de seguridad:** `id` debe cumplir `^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}(?:-\d+)?$` (`400` si no cumple; bloquea `..`, `/`, `\`).
- **Response `200`:**
```json
{
  "id": "2026-12-16_14-05-30",
  "archivo": "2026-12-16_14-05-30_guia-linq-en-c.md",
  "titulo": "guia-linq-en-c",
  "messages": [
    { "role": "user", "content": "..." },
    { "role": "assistant", "content": "..." }
  ]
}
```
- **Errores:** `404` si no existe ningún `.md` con ese `id`.

---

## 3. Formato de archivo `.md` y parser

- **Convención de nombre:**
  - v2: `<id>_<slug-titulo>.md` (ej. `2026-12-16_14-05-30_guia-linq.md`).
  - v1 compatible: `<id>.md` (ej. `2026-11-14_19-30-12.md`, `titulo` mostrado = el propio `id`).
  - Si se crea una charla nueva dentro del mismo segundo que otra existente con ese `id`, el nuevo `id` lleva sufijo `-2`, `-3` (`2026-12-16_14-05-30-2`).
- **Sanitización de `titulo` a `slug`:** minúsculas, sin acentos/diacríticos, reemplazar espacios/símbolos no `[a-z0-9-]` por `-`, colapsar guiones repetidos, recortar guiones en extremos, máximo 60 caracteres, evitar nombres vacíos (fallback `"charla"`) o reservados de Windows.
- **Actualización / cambio de título por `id`:**
  1. Se busca el archivo existente cuyo nombre sea `<id>.md` o empiece por `<id>_`.
  2. Se escribe el contenido nuevo en un temporal `.tmp` dentro de la misma carpeta.
  3. Se mueve sobre `<id>_<slug-nuevo>.md` (`overwrite: true`).
  4. Si existía un archivo anterior de ese `id` con distinto nombre, se elimina tras completarse el `Move`.
- **Parser `.md` → `messages`:**
  - Recorre línea a línea manteniendo el estado de cerca de código abierta (carácter y longitud `>= 3`).
  - Solo inicia un turno nuevo cuando **no** está dentro de una cerca abierta y la línea es exactamente `## Usuario` o `## Asistente`.
  - Recorta las líneas en blanco separadoras entre turnos, preservando intactos los saltos internos del mensaje.

---

## 4. Almacenamiento en el navegador (`localStorage`)

| Clave | Propósito | Estructura JSON |
| --- | --- | --- |
| `ollamaClient.v2.defaults` | Valores por defecto configurables al abrir pestaña nueva o pulsar "Restablecer". | `{ "system": "Eres un asistente experto y preciso. Responde en español de forma clara, directa y estructurada, adaptando el detalle al nivel de la pregunta. Incluye ejemplos breves y concretos cuando ayuden a entender la solución; si falta contexto o no estás seguro de algo, indícalo en lugar de suponerlo.", "temperature": null, "num_ctx": null, "keep_alive": "10m" }` |
| `ollamaClient.v2.presets` | Lista de presets con nombre creados por el usuario. | `[{ "id": "uuid", "nombre": "C# rápido", "modelo": "qwen2.5:7b", "system": "...", "temperature": 0.2, "num_ctx": 8192, "keep_alive": "10m" }]` |

*(Los ajustes activos de la pestaña siguen pudiendo sobrescribirse en `sessionStorage` o cargarse desde `ollamaClient.v2.defaults` al iniciar la sesión.)*

---

## 5. Plan de pruebas unitarias (monousuario)

Sin pruebas pesadas de estrés/rendimiento; foco en corrección de lógica, parser, seguridad y contratos.

### Backend (`tests/OllamaClient.Tests`, xUnit)
- **`ExportacionTests`:**
  - `ArmarMarkdown`: omite roles distintos a `user`/`assistant`, omite mensajes vacíos, normaliza `\r\n`, conserva encabezados del modelo dentro de la respuesta.
  - `BalancearCercas`: cierra bloque cortado ```` ``` ```` o `~~~`; no rompe bloque de 4 backticks que contiene 3 backticks adentro.
  - `SlugTitulo`: limpia caracteres prohibidos en Win/Linux, acentos, espacios y longitud máxima.
  - `GuardarYRenombrarPorId`: crea archivo nuevo con `id`, actualiza contenido manteniendo `id`, renombra sin dejar duplicados si cambia el título y respeta compatibilidad v1 (`<id>.md`).
  - `ParsearMarkdown`: reconstruye turnos `user`/`assistant` ignorando `## Usuario` / `## Asistente` dentro de cercas de código.
- **`HostGuardMiddlewareTests`:** acepta `127.0.0.1:5750` y `localhost:5750`; responde `403` JSON con otros `Host` o sin `Host`.
- **`ConfiguracionLocalTests`:** fallback a `appsettings.json` cuando no existe `config.json`; rechazo de URLs inválidas (`ftp://`, relativas, vacías); lectura tras escritura atómica.
- **`CharlasEndpointTests`:** rechaza `id` con path traversal (`../`, espacios, nombres arbitrarios) con `400`; devuelve `404` JSON si el `id` no existe.
- **`OllamaApiTests`** (con `HttpMessageHandler` mockeado):
  - `ObtenerDetalleModeloAsync`: mapea respuesta de `/api/show` y propaga `404`/`502`.
  - `DetenerModeloAsync`: verifica envío de `keep_alive: 0` a `/api/generate`.
  - `EnviarChatAsync`: incluye `keep_alive` cuando viene informado y construye `[system] + messages`.

### Frontend (`frontend/`, Vitest + jsdom)
- **`useMarkdown.test.js`:**
  - Bloque de código con comillas `"`, `<script>` y caracteres especiales se renderiza seguro y el texto extraído de `<code>` para copiar es idéntico al original.
  - Links externos reciben `target="_blank"` y `rel="noopener noreferrer"`; XSS es neutralizado por `DOMPurify`.
- **`ndjson.test.js`:**
  - Procesa líneas partidas entre chunks, ignora líneas vacías/JSON roto y procesa el último fragmento aunque llegue sin `\n` final.
- **`ChatContext.test.js`:**
  - Reducer de mensajes, `sinExportar`, edición de mensaje del usuario (actualiza texto y descarta turnos posteriores) y cálculo de `hayCharlaSinExportar`.
- **`settings.test.js`:**
  - Valores iniciales por defecto (`keep_alive: "10m"`, `system` genérico de fábrica, `temperature: null`, `num_ctx: null`), CRUD de presets en `localStorage` y tolerancia a JSON corrupto.

---

## 6. Build y publicación

1. Retirar los artefactos compilados de Git: `git rm -r --cached app/OllamaClient/wwwroot`.
2. Compilar el frontend (`cd frontend && npm ci && npm run lint && npm run test && npm run build`).
3. Ejecutar pruebas de backend (`dotnet test`).
4. Publicar zips autocontenidos para `win-x64` y `linux-x64` con `dotnet publish` (`-c Release --self-contained true -p:PublishSingleFile=true`) verificando que cada ejecutable sirva su `wwwroot` desde cualquier directorio de trabajo.
