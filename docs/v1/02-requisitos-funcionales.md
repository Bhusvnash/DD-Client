# 02 · Requisitos funcionales

Convención: cada requisito tiene una descripción y **criterios de aceptación** (CA). Los CA son la base para tus pruebas (máximo 2 pruebas end-to-end por requisito).

Todos los textos de la interfaz están en **español**.

---

## RF-01 · Listar y elegir modelo

La página muestra los modelos instalados en Ollama y permite elegir uno.

- CA1: al cargar, se llama a `GET /api/modelos` y se llena un selector con los nombres (ej. `qwen2.5:1.5b`).
- CA2: se selecciona el primer modelo por defecto.
- CA3: si no hay modelos, se muestra "No hay modelos instalados. Ejecuta `ollama pull <modelo>`" y el envío queda deshabilitado.

## RF-02 · Enviar mensajes y ver la respuesta en streaming

- CA1: `Enter` envía; `Shift+Enter` inserta salto de línea.
- CA2: el mensaje del usuario aparece al instante y la respuesta se va construyendo mientras llega.
- CA3: mientras se genera: botón Enviar y selector de modelo deshabilitados; botón **Detener** visible.
- CA4: en cada envío se manda el historial completo (más el system prompt si existe).
- CA5: si la conexión con Ollama falla a mitad de respuesta, se muestra el error dentro de la respuesta y se conserva lo recibido.
- CA6: no se envían mensajes vacíos o solo espacios.

## RF-03 · Cambiar de modelo a mitad de charla

- CA1: entre una respuesta y otra el selector está habilitado.
- CA2: el siguiente mensaje usa el modelo elegido, con el historial completo de la charla.
- CA3: cambiar de modelo no reinicia ni borra la charla.

## RF-04 · Detener la generación

- CA1: el botón Detener solo aparece mientras se genera.
- CA2: al pulsarlo se corta la lectura y **el servidor cancela la petición a Ollama** (Ollama deja de generar).
- CA3: lo generado hasta ese momento queda en el historial y entra en la exportación.
- CA4: tras detener, se puede enviar otro mensaje con normalidad.

## RF-05 · System prompt editable

El system prompt se edita en la ruta `/configuracion` de la SPA (React), enlazada desde el chat y de vuelta. Es la misma aplicación: cambiar de ruta no recarga el documento.

- CA1: `/configuracion` tiene un campo de texto para el system prompt, vacío por defecto.
- CA2: si no está vacío, el chat lo envía como primer mensaje con rol `system`.
- CA3: los cambios aplican desde el siguiente mensaje; no se reescribe el historial.
- CA4: el system prompt **no** aparece en la exportación.
- CA5: el valor se guarda en `sessionStorage` de la pestaña (clave y forma en `06-arquitectura-y-api.md`). El chat lo lee al enviar. Se conserva al ir y volver de la configuración y al recargar; se pierde al cerrar la pestaña.
- CA6: ir a `/configuracion` no abre el aviso de RF-11 y no descarga la charla: el estado sigue en memoria de React. Una recarga (`F5`, `Ctrl+R`) sí puede descartarla, y sigue vigente RF-11.

## RF-06 · Parámetros: temperature y num_ctx

`temperature` y `num_ctx` se editan en `/configuracion`, en el mismo formulario que el system prompt.

- CA1: dos campos numéricos. `temperature`: 0 a 2. `num_ctx`: entero ≥ 256.
- CA2: vacío significa "usar el valor por defecto del modelo": el parámetro no se envía.
- CA3: un valor fuera de rango muestra un mensaje junto al campo y no se guarda. El chat sigue usando el último valor válido guardado, o ninguno si nunca hubo uno.
- CA4: los valores guardados se envían en `options` y aplican desde el siguiente mensaje.
- CA5: se guardan en el mismo `sessionStorage` que el system prompt (RF-05 CA5).

## RF-07 · Renderizar markdown y bloques de código

- CA1: las respuestas del asistente se muestran con formato: títulos, listas, tablas, negritas, enlaces, código en línea y bloques con ```` ```lenguaje ````.
- CA2: el render es incremental mientras llega el streaming, sin congelar la página.
- CA3: los bloques de código llevan resaltado de sintaxis y muestran el nombre del lenguaje si viene indicado.
- CA4: el HTML resultante se **sanitiza** (el contenido del modelo no es de confianza); los enlaces abren en pestaña nueva.
- CA5: los mensajes del usuario se muestran como texto plano, conservando los saltos de línea.

## RF-08 · Copiar código

- CA1: cada bloque de código tiene un botón "Copiar".
- CA2: copia solo el contenido del bloque (sin el nombre del lenguaje ni decoraciones).
- CA3: al copiar, el botón muestra "¡Copiado!" durante ~1,5 s.

## RF-09 · Exportar la charla completa a `.md`

Detalle completo en [05-especificacion-exportacion.md](05-especificacion-exportacion.md).

- CA1: el botón "Exportar" está habilitado solo si hay al menos un mensaje con texto.
- CA2: se guarda la charla completa en `<Documentos del sistema>/ollamaClient/` con nombre basado en fecha y hora, **sin metadata**.
- CA3: el archivo contiene solo roles Usuario/Asistente y sus textos.
- CA4: al terminar, un **modal** muestra la ruta completa del archivo para copiar y pegar.
- CA5: si falla (permisos, disco, tamaño), se muestra un error claro y no queda un archivo a medias.

## RF-10 · Verificar e iniciar Ollama

- CA1: al arrancar el servidor y cada vez que carga la página se comprueba `GET /api/version` contra Ollama.
- CA2: si no responde, el servidor ejecuta el comando de inicio según el SO y espera hasta 15 s (sondeo cada 500 ms):
  - Linux: `systemctl start ollama`; si falla, `ollama serve` en segundo plano.
  - Windows: `ollama serve` en segundo plano, sin ventana.
- CA3: si tras la espera sigue sin responder, la página muestra un aviso con instrucciones y un botón **Reintentar**, y el envío queda deshabilitado.
- CA4: el servidor nunca usa `sudo` ni pide contraseñas.
- CA5: al cerrar el cliente no se detiene Ollama.

## RF-11 · Aviso de charla sin exportar

Una charla está **sin exportar** si tiene mensajes y (nunca se exportó, o cambió después de la última exportación).

- CA1: el botón **Nueva charla** y las teclas `F5` / `Ctrl+R` (recarga) abren un modal con tres opciones: **Cancelar** (vuelve a la charla), **Exportar** (ejecuta RF-09 y vuelve a la charla) y **Salir / Recargar** (descarta y continúa).
- CA2: si no hay nada sin exportar, la acción continúa sin aviso.
- CA3: al cerrar la pestaña o usar el botón de recarga del navegador, se activa el diálogo nativo del navegador (`beforeunload`).
- CA4: la navegación a `/configuracion` no cuenta como descarte (RF-05 CA6).
- Limitación: los navegadores **no permiten personalizar** ese diálogo ni añadir botones, así que ahí no se puede ofrecer "Exportar". Por eso CA1 intercepta las recargas por teclado y el botón propio.

## RF-12 · Consultar modelos en ejecución (`ollama ps`)

La pantalla Configuración (`/configuracion`) muestra qué modelos tiene Ollama cargados en memoria. Equivale a ejecutar `ollama ps` (`GET /api/ps` de Ollama).

- CA1: al abrir la página y al pulsar **Actualizar** se llama a `GET /api/ps`.
- CA2: cada modelo cargado muestra nombre, tamaño en memoria, VRAM si la respuesta la trae, longitud de contexto si viene, y cuándo expira (`expires_at`).
- CA3: si la lista viene vacía, se muestra "No hay modelos cargados en memoria."
- CA4: si Ollama no responde, se muestra el error en español y no se inventan filas.
- CA5: la consulta es de solo lectura. Descargar un modelo de la memoria queda en TF-02.
