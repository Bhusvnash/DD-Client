# 10 · Pendientes para cerrar la v1

La decisión de stack ya es **React 19 + Vite** (`01`, `03`, `06`). El front vanilla está archivado en `legacy/front-vanilla/` y no se sirve. `Estado.md` describe ese código; al portar cada RF a `frontend/src` hay que volver a marcarlo.

El andamiaje (`frontend/`, `outDir` hacia `wwwroot`) ya existe. Falta el proxy de Vite, las pantallas y quitar la dependencia mental del HTML suelto.

## Resumen

| RF | Estado en código vanilla | Qué falta |
|---|---|---|
| RF-01 a RF-04 | Listo | — |
| RF-05 | Parcial | CA1: el campo no arranca vacío → **D-1** |
| RF-06 | Listo | — |
| RF-07, RF-08 | Listo | — |
| RF-09 | Listo | Verificar el balanceo de cercas anidadas → **B-4** |
| RF-10 | Parcial | No existe `OllamaLauncher` → **B-1** |
| RF-11 | Listo | Reescribir al migrar (ya no hay snapshot) → **M-4** |
| RF-12 | Listo | — |
| RF-13 | Sin requisito escrito | Formalizado en `02`; confirmar → **D-3** |
| RNF-01 | Parcial | `HostGuardMiddleware` vacío y sin registrar → **B-3** |

## Decisiones que necesito de ti

Las dejé con un valor por defecto en los documentos; cámbialo si no te cuadra.

- **D-1 · System prompt por defecto (RF-05 CA1).** Tu archivo de estado dice que el campo "no arranca vacío" (`systemPorDefecto()` en `api.js`). Opciones:
  - a) **Vacío** (lo que dice `02`): se corrige el código. Mi recomendación: un texto invisible o difícil de notar cambia el comportamiento del modelo sin que lo pidas.
  - b) **Con un texto inicial editable**: se cambia CA1 y hay que decidir el texto. Vaciar el campo = sin system prompt.
  - En `02` quedó (a) con una marca de "decisión abierta".
- **D-2 · Front como SPA (RF-05 CA6, RF-11).** Asumí que el front React es **una sola app con React Router** (rutas `/` y `/configuracion`), no dos páginas HTML. Consecuencia buena: ir a Configuración ya no recarga nada, así que **desaparece el snapshot** `ollamaClient.charla`, el chequeo `navigation.type === "reload"` y el problema de cuota de `sessionStorage` que te mencioné. Si prefieres dos páginas (Vite multipágina), el RF-05 CA6 original sigue vigente.
- **D-3 · Barra lateral (RF-13).** Escribí RF-13 a partir del nombre `barra.js` ("ocultar la barra lateral") y del diseño de la UI. Confirma que describe lo que hace y si el estado oculta/muestra se recuerda al recargar.

## Backend

- [ ] **B-1 · `OllamaLauncher` (RF-10)**
  - Archivos: `Services/OllamaLauncher.cs` (nuevo), `Services/OllamaApi.cs` o `Endpoints/OllamaEndpoints.cs` (`MapEstado`), `Models/EstadoOllama.cs`, `Program.cs` (registro).
  - Hacer: si `/api/version` no responde, ejecutar el comando según SO (Linux: `systemctl start ollama` y, si falla, `ollama serve` en segundo plano; Windows: `ollama serve` sin ventana), sondear cada 500 ms hasta 15 s, y devolver `iniciado` si lo logra. Sin `sudo`.
  - Listo cuando: con Ollama apagado, `GET /api/estado` devuelve `iniciado` (o `inactivo` con `detalle` tras 15 s) y el front habilita el envío.
- [x] **B-2 · Error en español en `/api/ps` (RF-12 CA4)**
  - Archivos: `Services/OllamaApi.cs` (`ObtenerModelosEnMemoriaAsync`), `Endpoints/OllamaEndpoints.cs` (`MapCargados`). En el front, la pantalla Configuración (hoy la referencia está en `legacy/front-vanilla/js/config.js`, `cargarPs`).
  - Hacer: no devolver `[]` cuando Ollama no responde; responder `{ "error": "..." }` con 502 o 503 y mostrarlo en la tabla sin filas inventadas.
  - Revisar de paso que `/api/modelos` y `/api/chat` cumplen el contrato "errores = JSON `{ error }`".
- [ ] **B-3 · `HostGuardMiddleware` (RNF-01)**
  - Archivos: `Middleware/HostGuardMiddleware.cs` (hoy clase vacía), `Program.cs` (registrar antes de archivos estáticos y endpoints).
  - Hacer: aceptar solo `127.0.0.1:5750` y `localhost:5750`; el resto → error JSON con 403 (o el código que prefieras). `AllowedHosts: "*"` de `appsettings.json` no cubre esto.
  - En desarrollo con Vite funciona sin cambios si el proxy usa `changeOrigin: true` (lo verifiqué: el backend ve `Host: 127.0.0.1:5750`; con `false` vería `127.0.0.1:5173` y lo bloquearía).
- [ ] **B-4 · Cercas de código en `ArmarMarkdown()` (RF-09)**
  - Archivo: `Services/Exportacion.cs`.
  - Hacer: verificar que NO cierra por "número impar de cercas" (regla antigua, incorrecta con cercas anidadas). Debe seguir la regla de `05` (cerca abierta con su carácter y largo).
  - Listo cuando: un mensaje con ```` ```` ```` que contiene ```` ``` ```` se exporta intacto, y uno cortado a mitad de bloque queda cerrado.
- [ ] **B-5 · Rutas de la SPA en el servidor** (necesario solo tras migrar a React)
  - Archivo: `Program.cs`.
  - Hacer: `app.MapFallback("/api/{**ruta}", ...)` que devuelva 404 JSON y `app.MapFallbackToFile("index.html")` para las rutas de la SPA. Código verificado en `06`.
  - Listo cuando: recargar `/configuracion` en el puerto 5750 devuelve la app, `/api/inexistente` devuelve 404 JSON y un `.js` inexistente devuelve 404.
- [ ] **B-6 · Raíz de contenido al publicar** (`08`)
  - Archivo: `Program.cs`.
  - Hacer: `ContentRootPath` = carpeta del ejecutable cuando exista `wwwroot` allí. Código verificado en `08`.
  - Listo cuando: el ejecutable publicado, lanzado desde cualquier carpeta, sirve la app.

## Migración del front a Vite + React

Antes de empezar: **etiqueta o rama del front vanilla** (`git tag v1-vanilla`). El primer `npm run build` **vacía `wwwroot`** (comprobado: borra cualquier archivo que no venga del build), así que lo que hoy vive ahí desaparece.

Mapa de lo que ya tienes a cómo se rehace:

| Código vanilla | En React |
|---|---|
| `js/api.js` (`obtenerModelos`, `enviarChat`, `obtenerEstado`, `obtenerPs`) | `src/api.js`: son funciones `fetch`, se portan casi tal cual |
| `js/chat.js`: estado, `enviarTexto`, `armarPeticion`, `leerLineas` / `consumirLineas`, `programarPintado` | Contexto de la charla (por encima del router). `leerLineas` / `consumirLineas` se reutilizan como funciones |
| `js/chat.js`: `hayCharlaSinExportar`, `pedirDescarte`, `vaciarCharla`, F5 / Ctrl+R, `beforeunload` | Mismo comportamiento en un efecto del contexto (RF-11) |
| `js/chat.js`: `guardarSnapshot`, `restaurarCharla` · `js/config.js`: `guardarModelo` | **Se eliminan** (D-2) |
| `js/ui.js` (`pintarModelos`, `crearMensaje`, `actualizarControles`, `pintarEstadoOllama`…) | Componentes: selector de modelo, mensaje, aviso de Ollama, controles del chat |
| `js/markdown.js` | `src/markdown.js` (marked + highlight.js + DOMPurify, reutilizable) y un componente que inserta el HTML ya sanitizado |
| `js/export.js` | Botón Exportar + modal con la ruta (el mismo en ambas pantallas) |
| `js/config.js` (`guardarAjustes`, `validar`, `cargarPs`, `pintarPs`) | Página `Configuracion` |
| `js/barra.js` | Componente de barra lateral con estado ocultar/mostrar |
| `index.html`, `configuracion.html` | Un solo `index.html` de Vite + rutas `/` y `/configuracion` |
| `lib/*` | Dependencias de npm (se importan, no se copian) |

- [ ] **M-1 · Andamiaje** (`07`, pasos 6 y 7): `frontend/`, dependencias, `vite.config.js` con proxy y `outDir`. *Listo cuando* `http://127.0.0.1:5173/api/estado` responde lo mismo que el puerto 5750.
- [ ] **M-2 · Estado compartido**: contexto de la charla y de los ajustes (clave `ollamaClient.ajustes` en `sessionStorage`).
- [ ] **M-3 · Chat** (RF-01 a RF-04, RF-07, RF-08): selector, envío, streaming, detener, markdown, copiar código. Reutilizar `leerLineas` / `consumirLineas`.
- [ ] **M-4 · Aviso de charla sin exportar** (RF-11): modal con Cancelar / Exportar / Salir / Recargar, F5 / Ctrl+R, `beforeunload`. Ir a Configuración **no** lo abre.
- [ ] **M-5 · Exportar** (RF-09): botón y modal con la ruta, en el chat y en Configuración.
- [ ] **M-6 · Configuración** (RF-05, RF-06, RF-12): system prompt, parámetros con validación, tabla de modelos en memoria con **Actualizar**.
- [ ] **M-7 · Barra lateral** (RF-13): navegación Chat / Configuración, Nueva charla, ocultar y mostrar.
- [x] **M-8 · Front vanilla fuera del build.** Ya está en `legacy/front-vanilla/`. `app/OllamaClient/wwwroot/` es salida de Vite (`emptyOutDir`). Falta tratarla como generada en `.gitignore` si aún se versiona.

Aviso sobre modales: el JavaScript de Bootstrap manipula el DOM por su cuenta y choca con React. Para los modales usa `react-bootstrap` (o un modal propio), no `bootstrap.Modal` a mano.

## Pulido y publicación

- [ ] **P-1 · Estados vacíos y de error** presentes en la UI: RF-01 CA3, RF-09 CA5, RF-10 CA3, RF-12 CA3 y CA4.
- [ ] **P-2 · Todo en español**, incluidos los mensajes de error del servidor.
- [ ] **P-3 · Sin red externa:** abre las herramientas de desarrollo del navegador y comprueba que no hay peticiones fuera de `127.0.0.1` (sin CDN ni fuentes externas) (RNF-04).
- [ ] **P-4 · `README.md` en español** (requisitos, descarga, ejecución en Win 11 y CachyOS, dónde se guardan las exportaciones, limitaciones: aviso nativo al cerrar pestaña, SmartScreen).
- [ ] **P-5 · `LICENSE` (MIT) y `.gitignore`** (`node_modules`, `dist`, `wwwroot` generado).
- [ ] **P-6 · Release** (`08`): `npm run build`, `dotnet publish` para `win-x64` y `linux-x64`, un zip por SO.
- [ ] **P-7 · Probar el zip en el otro SO**, ejecutando desde otra carpeta.
- [ ] **P-8 · Pruebas E2E (a tu cargo):** máximo 2 por RF (13 RF → hasta 26). La materia prima son los criterios de aceptación de `02` y de `05`.

## Orden sugerido

1. `git tag v1-vanilla`.
2. Cierra el backend: B-1 a B-4 (no dependen del front).
3. Migra: M-1 → M-2 → M-3 → M-5 → M-6 → M-4 → M-7. Añade B-5 y B-6 en cuanto el front compilado viva en `wwwroot`.
4. M-8 y pulido (P-1 a P-5).
5. Release y pruebas (P-6 a P-8).

## Para tu archivo de estado por RF

- Agrega **RF-13**.
- Cuando migres, las rutas `wwwroot/js/*` y `wwwroot/index.html` pasan a `frontend/src/...`.

## Qué cambió en los documentos (v1 → v2)

| Archivo | Cambio |
|---|---|
| `README.md` | Índice con `10-pendientes-v1.md`; stack React + Vite |
| `01` | Stack con React + Vite; supuestos actualizados; alcance incluye Configuración, modelos en memoria y barra lateral |
| `02` | RF-05, RF-06 y RF-12 con tu redacción adaptada a la SPA; RF-03 CA4; RF-09 CA6; RF-11 reescrito; **RF-13 nuevo**; estado por RF |
| `03` | RNF-01 (host y proxy), RNF-03 (ajustes en `sessionStorage`), RNF-04, RNF-05 y RNF-06 con el nuevo front |
| `04` | CU-04 y CU-08 ajustados; **CU-09 y CU-10 nuevos** |
| `05` | Regla de cercas de código **corregida** (la anterior fallaba con cercas anidadas); exportar desde ambas pantallas |
| `06` | Tu versión como base; SPA, `Exportacion` en lugar de `ExportService`, `Models/`, estructura con `frontend/`, rutas de la SPA y desarrollo con proxy |
| `07` | Node.js, creación del front con Vite, proxy, flujo de dos procesos; sin descarga manual de librerías |
| `08` | Build del front antes de publicar; raíz de contenido y rutas de la SPA verificadas |
| `09` | TF-01 reducida a recursos del sistema (los modelos en ejecución ya son RF-12) |
