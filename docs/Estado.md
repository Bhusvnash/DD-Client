# Estado por requisito funcional

`[x]` listo en el código probado · `[ ]` pendiente.
El backend está en `app/OllamaClient/`. La interfaz de usuario es una SPA en React 19 + Vite en `frontend/src/` (el código vanilla previo está archivado en `legacy/front-vanilla/`).

## RF-01 · Listar y elegir modelo

- [x] `Services/OllamaApi.cs` _ObtenerModelosAsync()_ — `GET /api/tags`
- [x] `Endpoints/OllamaEndpoints.cs` _MapModelos()_ — `GET /api/modelos`
- [x] `Models/RespuestaTags.cs` _Modelo_, _RespuestaTags_
- [x] `frontend/src/services/api.js` _obtenerModelos()_
- [x] `frontend/src/components/ModelSelector.jsx` — selector con nombres de modelo; primer modelo seleccionado por defecto
- [x] `frontend/src/pages/ChatPage.jsx` — carga modelos al iniciar y actualiza el estado global
- [x] `frontend/src/components/Composer.jsx` — deshabilita el envío si no hay modelos instalados

## RF-02 · Enviar mensajes y ver la respuesta en streaming

- [x] `Services/OllamaApi.cs` _EnviarChatAsync()_ — `POST /api/chat` con `stream: true`
- [x] `Endpoints/OllamaEndpoints.cs` _TransmitirChat()_ — NDJSON
- [x] `Models/PeticionChat.cs` _PeticionChat_, _MensajeChat_
- [x] `frontend/src/services/api.js` _enviarChat()_
- [x] `frontend/src/components/Composer.jsx` — `Enter` envía, `Shift+Enter` salta de línea; valida texto no vacío
- [x] `frontend/src/contexts/ChatContext.jsx` — streaming NDJSON, historial acumulado, captura errores a mitad de stream
- [x] `frontend/src/components/MessageList.jsx`, `UserMessage.jsx`, `AssistantMessage.jsx` — renderizado de mensajes y respuesta en curso

## RF-03 · Cambiar de modelo a mitad de charla

- [x] `frontend/src/components/ModelSelector.jsx` — selector habilitado al terminar la generación
- [x] `frontend/src/contexts/ChatContext.jsx` — envía el modelo seleccionado e historial completo sin reiniciar la conversación
- [x] `frontend/src/App.jsx`, `ChatContext.jsx` — estado del chat compartido sobre el enrutador; no se pierde al navegar a Configuración

## RF-04 · Detener la generación

- [x] `frontend/src/components/Composer.jsx` — botón Detener (`#btn-detener`) visible solo durante la generación
- [x] `frontend/src/contexts/ChatContext.jsx` — `AbortController` asociado a la llamada en curso
- [x] `Endpoints/OllamaEndpoints.cs` _TransmitirChat()_ — `RequestAborted` corta la copia y detiene a Ollama
- [x] `frontend/src/contexts/ChatContext.jsx` — el texto recibido hasta el corte se conserva en `state.mensajes` y se puede exportar

## RF-05 · System prompt editable

- [x] `frontend/src/pages/ConfigPage.jsx` — campo `#system`, formulario `#form-ajustes`
- [x] `frontend/src/services/settings.js` — `sessionStorage` (`ollamaClient.ajustes`), `SYSTEM_POR_DEFECTO`, `normalizarSystem()`
- [x] `frontend/src/contexts/ChatContext.jsx` — lee ajustes e incluye el rol `system` al inicio si está definido
- [x] `Services/OllamaApi.cs` _EnviarChatAsync()_ — antepone el mensaje `system`
- [x] `Services/Exportacion.cs` _ArmarMarkdown()_ — no incluye el rol `system` en la exportación

## RF-06 · Parámetros: temperature y num_ctx

- [x] `frontend/src/pages/ConfigPage.jsx` — campos `#temperature` y `#num-ctx` con validación en cliente
- [x] `frontend/src/services/settings.js` — persistencia en `sessionStorage` (`ollamaClient.ajustes`)
- [x] `Models/PeticionChat.cs` _OpcionesChat_
- [x] `Services/OllamaApi.cs` _EnviarChatAsync()_ — omite `options` nulas
- [x] `frontend/src/contexts/ChatContext.jsx` — aplica las opciones en el siguiente mensaje

## RF-07 · Renderizar markdown y bloques de código

- [x] `frontend/src/hooks/useMarkdown.js` — marked, highlight.js y DOMPurify; enlaces en pestaña nueva
- [x] `frontend/src/components/AssistantMessage.jsx` — renderizado seguro del HTML generado
- [x] `frontend/src/components/UserMessage.jsx` — renderizado en texto plano
- [x] `frontend/src/contexts/ChatContext.jsx` — actualización incremental durante el streaming

## RF-08 · Copiar código

- [x] `frontend/src/hooks/useMarkdown.js` — botón Copiar (`.btn-copiar`) inyectado en cada bloque de código
- [x] `frontend/src/components/MessageList.jsx` — manejador de copia a portapapeles (`navigator.clipboard`) y feedback «¡Copiado!» ~1,5 s

## RF-09 · Exportar la charla completa a `.md`

- [x] `Services/Exportacion.cs` _ArmarMarkdown()_ — solo Usuario / Asistente, sin metadata
- [x] `Services/Exportacion.cs` _GuardarAsync()_ — `Documentos/ollamaClient/`, nombre por fecha, guardado atómico
- [x] `Endpoints/ExportacionEndpoints.cs` _Exportar()_, _UseLimiteExportacion()_
- [x] `Models/PeticionExportar.cs` _PeticionExportar_, _RespuestaExportar_
- [x] `frontend/src/services/api.js` _exportarCharla()_
- [x] `frontend/src/components/ExportModal.jsx` (`ExportButton`) y `ExportDialog.jsx` — botón de exportar y diálogo modal con la ruta del archivo
- [x] `frontend/src/pages/ChatPage.jsx`, `frontend/src/pages/ConfigPage.jsx` — exportación disponible en ambas vistas
- [x] `Program.cs` registra _Exportacion_ y _MapExportacionEndpoints()_

## RF-10 · Verificar e iniciar Ollama

- [x] `Services/OllamaApi.cs` _ObtenerEstadoAsync()_ — `GET /api/version`
- [x] `Endpoints/OllamaEndpoints.cs` _MapEstado()_ — `GET /api/estado`
- [x] `Models/EstadoOllama.cs`
- [x] `frontend/src/services/api.js` _obtenerEstado()_
- [x] `frontend/src/components/OllamaStatus.jsx` — banner de aviso cuando Ollama está inactivo
- [x] `frontend/src/pages/ChatPage.jsx` — comprueba el estado al cargar y deshabilita el envío si no responde
- [x] `Program.cs` no detiene Ollama al cerrar el cliente
- [ ] `Services/OllamaLauncher.cs` — pendiente B-1: autoarranque del proceso Ollama según SO y sondeo de 15 s

## RF-11 · Aviso de charla sin exportar

- [x] `frontend/src/contexts/ChatContext.jsx` — control de `sinExportar`, `hayCharlaSinExportar()`, `pedirDescarte()`, `vaciarCharla()`
- [x] `frontend/src/components/DiscardModal.jsx` — modal `#modal-sin-exportar` con opciones Cancelar, Exportar y Descartar
- [x] `frontend/src/contexts/ChatContext.jsx` — intercepta `F5`, `Ctrl+R` / `Cmd+R` y evento `beforeunload` del navegador
- [x] `frontend/src/components/Sidebar.jsx` — el botón «Nueva charla» dispara el aviso si hay mensajes sin exportar

## RF-12 · Consultar modelos en ejecución (`ollama ps`)

- [x] `Services/OllamaApi.cs` _ObtenerModelosEnMemoriaAsync()_ — `GET /api/ps` con error en español (502/504)
- [x] `Endpoints/OllamaEndpoints.cs` _MapCargados()_ — `GET /api/ps`
- [x] `Models/RespuestaTags.cs` _Modelo_ (`size`, `size_vram`, `context_length`, `expires_at`)
- [x] `frontend/src/services/api.js` _obtenerPs()_
- [x] `frontend/src/pages/ConfigPage.jsx` — tabla de modelos en memoria, botón Actualizar, aviso de lista vacía (CA3) y mensaje de error en español (CA4)

## RF-13 · Barra lateral con navegación y colapso

- [x] `frontend/src/components/Sidebar.jsx` — barra `#barra` con botones de colapso/expansión, enlaces a Chat (`/`) y Configuración (`/configuracion`), botón «Nueva charla» y widget de estado
- [x] `frontend/src/components/Sidebar.jsx` — recuerda estado colapsado/abierto en `sessionStorage` (`ollamaClient.barra`)
- [x] `frontend/src/styles/app.css` — estilos y transiciones de la barra lateral

## Fuera de los RF

- [x] `Program.cs` — URL `127.0.0.1:5750`, `HttpClient` de _OllamaApi_, archivos estáticos desde `wwwroot`, endpoints `/api`
- [x] `Services/OllamaOptions.cs`, `appsettings.json` — `Ollama:BaseUrl`
- [x] `frontend/src/App.jsx` — rutas SPA con React Router (`/`, `/configuracion`)
- [x] `frontend/src/styles/app.css` — hojas de estilo consolidadas
- [x] `frontend/vite.config.js` — proxy a `127.0.0.1:5750` y build hacia `app/OllamaClient/wwwroot`
- [ ] `Middleware/HostGuardMiddleware.cs` — pendiente B-3 (RNF-01): restricción de host local 127.0.0.1 / localhost
