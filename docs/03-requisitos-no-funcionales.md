# 03 · Requisitos no funcionales

## RNF-01 · Acceso solo local y seguridad básica

- El servidor escucha únicamente en `127.0.0.1`, puerto fijo (propuesto: **5750**).
- Se valida el encabezado `Host`: solo `127.0.0.1:5750` y `localhost:5750` (evita ataques de DNS rebinding).
- No se habilita CORS: solo la propia página puede llamar a la API.
- El servidor decide el nombre y la ruta del archivo exportado; la página nunca envía rutas (sin riesgo de escribir fuera de la carpeta).

## RNF-02 · Plataformas y distribución

- Windows 11 x64 y CachyOS (Linux x64). No se soportan otros SO en v1.
- Cada release es un zip por SO con el ejecutable autocontenido (no requiere instalar .NET) y la carpeta `wwwroot`.
- Navegadores objetivo: versiones actuales de Firefox, Chrome y Edge.

## RNF-03 · Sin persistencia

- Las charlas viven en la memoria de la SPA (estado de React). Al cerrar la pestaña o recargar se pierden, salvo que se hayan exportado.
- El servidor no guarda estado de charlas ni de ajustes.
- System prompt, `temperature` y `num_ctx` viven en `sessionStorage` de la pestaña (RF-05, RF-06): sobreviven al cambio de ruta (`/` ↔ `/configuracion`) y a una recarga, y se pierden al cerrar la pestaña. No hay archivo ni base de datos.
- Ir a Configuración no copia la charla a `sessionStorage` (RF-05 CA6): no hay recarga de página. Esa copia no sustituye a la exportación.

## RNF-04 · Funciona sin internet

- React, el renderizador de markdown, el sanitizador y el resaltador de sintaxis entran en el **build** que Vite deja en `wwwroot`. En ejecución no hay CDN ni peticiones para bajar librerías.
- Node.js se usa para desarrollar y para compilar el front. El zip publicado no lo necesita.
- Sin telemetría ni peticiones a servicios externos. El único destino de red es Ollama en `localhost`.

## RNF-05 · Interfaz

- En español. Una SPA en **React 19**, compilada con **Vite**. El crecimiento de la interfaz (más pantallas, estado compartido, streaming) se hace con componentes y rutas, no con páginas HTML sueltas.
- Dos rutas de la misma aplicación, con una barra para pasar de una a la otra:
  - `/`: chat, selector de modelo, exportar.
  - `/configuracion`: system prompt, `temperature`, `num_ctx` y la lista de `ollama ps` (RF-05, RF-06, RF-12).
- Usable en pantalla de escritorio y razonable en ventanas angostas.
- Respuestas del modelo y texto del usuario siempre se escapan o sanitizan antes de insertarse en el DOM.
- Los datos de `ollama ps` (nombres, tamaños, errores) se insertan como texto, nunca como HTML.

## RNF-06 · Mantenibilidad

- Servidor dividido en piezas pequeñas: lanzador de Ollama, cliente de Ollama, servicio de exportación, endpoints.
- Frontend en carpetas por responsabilidad bajo `frontend/src`: `pages` (chat y configuración), `modules` (piezas de UI), `services` (llamadas a la API) y `utils` (markdown y streaming). Ver la estructura en `06-arquitectura-y-api.md`.
- Cada requisito funcional puede probarse de punta a punta contra la página.

## RNF-07 · Rendimiento y tamaño

Objetivos de diseño (propuestos, ajustables):

- Una charla de **≥ 200 mensajes o ≥ 1 MB de texto** se exporta completa, sin truncar y sin congelar la página.
- Límite de cuerpo del endpoint de exportación: 50 MB (configurable).
- El render de markdown durante el streaming se agrupa (p. ej. cada 50–100 ms) para no bloquear la interfaz.
- El proxy de streaming no acumula la respuesta en memoria: reenvía línea a línea.

## RNF-08 · Licencia y proyecto abierto

- Código abierto, sin fines de lucro. Licencia propuesta: **MIT**.
- README en español con requisitos, instalación, uso y limitaciones conocidas.
- Sin dependencias de pago.
