# Estado por requisito funcional

`[x]` listo en el código que ya se probó · `[ ]` pendiente. El servidor está en `app/OllamaClient/`. Las rutas `legacy/front-vanilla/` son el front JavaScript anterior; la interfaz vigente es React (`frontend/src`, ver `06`).

## RF-01 · Listar y elegir modelo

- [x] `Services/OllamaApi.cs` _ObtenerModelosAsync()_ — `GET /api/tags`
- [x] `Endpoints/OllamaEndpoints.cs` _MapModelos()_ — `GET /api/modelos`
- [x] `Models/RespuestaTags.cs` _Modelo_, _RespuestaTags_
- [x] `legacy/front-vanilla/js/api.js` _obtenerModelos()_
- [x] `legacy/front-vanilla/js/ui.js` _pintarModelos()_ — primer modelo por defecto; aviso si la lista viene vacía
- [x] `legacy/front-vanilla/js/chat.js` _cargarPagina()_ — deshabilita el envío si no hay modelos
- [x] `legacy/front-vanilla/index.html` `#selector-modelo`, `#aviso-modelos`

## RF-02 · Enviar mensajes y ver la respuesta en streaming

- [x] `Services/OllamaApi.cs` _EnviarChatAsync()_ — `POST /api/chat` con `stream: true`
- [x] `Endpoints/OllamaEndpoints.cs` _TransmitirChat()_ — NDJSON
- [x] `Models/PeticionChat.cs` _PeticionChat_, _MensajeChat_
- [x] `legacy/front-vanilla/js/api.js` _enviarChat()_
- [x] `legacy/front-vanilla/js/chat.js` _enviarTexto()_ — Enter envía, Shift+Enter no; no manda texto vacío
- [x] `legacy/front-vanilla/js/chat.js` _leerLineas()_, _consumirLineas()_ — error a mitad de stream dentro de la respuesta
- [x] `legacy/front-vanilla/js/ui.js` _agregarMensajeUsuario()_, _actualizarUltimoAsistente()_, _actualizarControles()_
- [x] `legacy/front-vanilla/index.html` `#form-mensaje`, `#entrada`, `#btn-enviar`

## RF-03 · Cambiar de modelo a mitad de charla

- [x] `legacy/front-vanilla/js/ui.js` _actualizarControles()_ — el selector vuelve a habilitarse al terminar
- [x] `legacy/front-vanilla/js/chat.js` _armarPeticion()_ — modelo elegido e historial completo; no borra la charla
- [x] `legacy/front-vanilla/js/config.js` _guardarModelo()_ — conserva el modelo al ir a configuración

## RF-04 · Detener la generación

- [x] `legacy/front-vanilla/index.html` `#btn-detener` — solo visible mientras se genera
- [x] `legacy/front-vanilla/js/chat.js` _AbortController_ en _enviarTexto()_
- [x] `Endpoints/OllamaEndpoints.cs` _TransmitirChat()_ — _RequestAborted_ corta la petición a Ollama
- [x] `legacy/front-vanilla/js/chat.js` lo generado queda en `estado.mensajes` y entra en la exportación

## RF-05 · System prompt editable

- [x] `legacy/front-vanilla/configuracion.html` `#system`, `#form-ajustes`
- [x] `legacy/front-vanilla/js/config.js` _guardarAjustes()_ — `sessionStorage` `ollamaClient.ajustes`
- [x] `legacy/front-vanilla/js/chat.js` _leerAjustes()_, _armarPeticion()_ — lo envía como rol `system` si no está vacío
- [x] `Services/OllamaApi.cs` _EnviarChatAsync()_ — antepone el mensaje `system`
- [x] `Services/Exportacion.cs` _ArmarMarkdown()_ — no escribe el rol `system`
- [x] `legacy/front-vanilla/js/chat.js` _guardarSnapshot()_, _restaurarCharla()_ — ir a configuración no abre el aviso de RF-11; una recarga descarta la copia
- [ ] `legacy/front-vanilla/js/api.js` _systemPorDefecto()_ — el campo no arranca vacío (CA1)

## RF-06 · Parámetros: temperature y num_ctx

- [x] `legacy/front-vanilla/configuracion.html` `#temperature`, `#num-ctx`
- [x] `legacy/front-vanilla/js/config.js` _leerTemperatura()_, _leerNumCtx()_, _validar()_ — fuera de rango no se guarda
- [x] `legacy/front-vanilla/js/config.js` _guardarAjustes()_ — mismo `sessionStorage` que el system prompt; vacío = no se envía
- [x] `Models/PeticionChat.cs` _OpcionesChat_
- [x] `Services/OllamaApi.cs` _EnviarChatAsync()_ — omite `options` nulas
- [x] `legacy/front-vanilla/js/chat.js` _armarPeticion()_ — aplica desde el siguiente mensaje

## RF-07 · Renderizar markdown y bloques de código

- [x] `legacy/front-vanilla/js/markdown.js` _renderizarMarkdown()_ — marked, highlight.js y DOMPurify; enlaces en pestaña nueva
- [x] `legacy/front-vanilla/lib/marked/marked.umd.js`
- [x] `legacy/front-vanilla/lib/highlight/highlight.min.js`
- [x] `legacy/front-vanilla/lib/dompurify/purify.min.js`
- [x] `legacy/front-vanilla/js/ui.js` _crearMensaje()_ — el usuario va en texto plano
- [x] `legacy/front-vanilla/js/chat.js` _programarPintado()_ — render incremental

## RF-08 · Copiar código

- [x] `legacy/front-vanilla/js/markdown.js` _renderer.code_ — botón Copiar por bloque
- [x] `legacy/front-vanilla/js/chat.js` clic en `.btn-copiar` — solo el código; «¡Copiado!» ~1,5 s

## RF-09 · Exportar la charla completa a `.md`

- [x] `Services/Exportacion.cs` _ArmarMarkdown()_ — solo Usuario / Asistente, sin metadata
- [x] `Services/Exportacion.cs` _GuardarAsync()_ — `Documentos/ollamaClient/`, nombre por fecha, escritura atómica
- [x] `Endpoints/ExportacionEndpoints.cs` _Exportar()_, _UseLimiteExportacion()_
- [x] `Models/PeticionExportar.cs` _PeticionExportar_, _RespuestaExportar_
- [x] `legacy/front-vanilla/js/export.js` _actualizarBotonExportar()_, _exportarCharla()_ — botón solo con texto; modal con la ruta; error sin archivo a medias
- [x] `legacy/front-vanilla/index.html` `#btn-exportar`, `#modal-exportada`, `#alerta-exportar`
- [x] `legacy/front-vanilla/configuracion.html` mismos controles de exportar
- [x] `Program.cs` registra _Exportacion_ y _MapExportacionEndpoints()_

## RF-10 · Verificar e iniciar Ollama

- [x] `Services/OllamaApi.cs` _ObtenerEstadoAsync()_ — `GET /api/version`
- [x] `Endpoints/OllamaEndpoints.cs` _MapEstado()_ — `GET /api/estado`
- [x] `Models/EstadoOllama.cs`
- [x] `legacy/front-vanilla/js/api.js` _obtenerEstado()_
- [x] `legacy/front-vanilla/js/ui.js` _pintarEstadoOllama()_
- [x] `legacy/front-vanilla/js/chat.js` _cargarPagina()_ — al cargar la página; envío deshabilitado si no responde
- [x] `legacy/front-vanilla/index.html` `#aviso-ollama`, `#btn-reintentar`
- [x] `Program.cs` no detiene Ollama al cerrar el cliente
- [ ] `Services/OllamaLauncher.cs` — no existe: si Ollama está caído no se ejecuta `systemctl start ollama` ni `ollama serve`, ni la espera de 15 s, ni el estado `iniciado`

## RF-11 · Aviso de charla sin exportar

- [x] `legacy/front-vanilla/js/chat.js` _hayCharlaSinExportar()_, _pedirDescarte()_, _vaciarCharla()_
- [x] `legacy/front-vanilla/index.html` `#btn-nueva`, `#modal-sin-exportar` — Cancelar, Exportar, Salir / Recargar
- [x] `legacy/front-vanilla/js/chat.js` intercepta F5 y Ctrl+R; _beforeunload_ para cerrar pestaña o recarga del navegador
- [x] `legacy/front-vanilla/js/chat.js` _guardarSnapshot()_ — el enlace a `configuracion.html` no descarta
- [x] `legacy/front-vanilla/js/export.js` _exportarCharla()_ — deja `sinExportar` en false

## RF-12 · Consultar modelos en ejecución (`ollama ps`)

- [x] `Services/OllamaApi.cs` _ObtenerModelosEnMemoriaAsync()_ — `GET /api/ps`
- [x] `Endpoints/OllamaEndpoints.cs` _MapCargados()_ — `GET /api/ps`
- [x] `Models/RespuestaTags.cs` _Modelo_ (`size`, `size_vram`, `context_length`, `expires_at`)
- [x] `legacy/front-vanilla/js/api.js` _obtenerPs()_
- [x] `legacy/front-vanilla/js/config.js` _cargarPs()_, _pintarPs()_ — al abrir y al pulsar Actualizar; lista vacía con el texto de CA3
- [x] `legacy/front-vanilla/configuracion.html` `#tabla-ps`, `#vacio-ps`, `#btn-actualizar`
- [ ] `Services/OllamaApi.cs` _ObtenerModelosEnMemoriaAsync()_ — si Ollama no responde devuelve `[]` en vez de un error en español (CA4)

## Fuera de los RF

- [x] `Program.cs` — URL `127.0.0.1:5750`, `HttpClient` de _OllamaApi_, archivos estáticos, mapas de `/api`
- [x] `Services/OllamaOptions.cs`, `appsettings.json` — `Ollama:BaseUrl`
- [x] `legacy/front-vanilla/css/app.css`
- [x] `legacy/front-vanilla/js/barra.js` — ocultar la barra lateral
- [x] `legacy/front-vanilla/lib/bootstrap/`, `legacy/front-vanilla/lib/bootstrap-icons/`
- [ ] `Middleware/HostGuardMiddleware.cs` — clase vacía (RNF-01); _Program.cs_ no la registra
