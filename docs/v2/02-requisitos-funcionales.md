# 02 · Requisitos funcionales v2

Todos los textos de la interfaz están en **español**. Cada requisito incluye criterios de aceptación (`CA`) verificables.

---

## RF-V2-01 · Estado de Ollama (sin auto-arranque)

La aplicación verifica si Ollama responde, sin intentar iniciar procesos del sistema operativo.

- **CA1:** Al iniciar la aplicación y al pulsar **Reintentar**, el frontend consulta `GET /api/estado`.
- **CA2:** Mientras la primera consulta está en curso (`'cargando'`), no se muestra el aviso de error.
- **CA3:** Si Ollama no responde (`'inactivo'`), se muestra un aviso en español con el detalle y un botón **Reintentar**; el envío de mensajes queda deshabilitado.
- **CA4:** El indicador de estado muestra la URL configurada real (no fija en código).
- **CA5:** El backend **nunca** ejecuta `systemctl`, `ollama serve` ni comandos del sistema para arrancar Ollama.

---

## RF-V2-02 · URL de Ollama configurable

El usuario puede consultar y cambiar la URL base de Ollama desde `/configuracion`.

- **CA1:** `/configuracion` muestra el campo de URL de Ollama precargado desde `GET /api/configuracion`.
- **CA2:** Al guardar una URL válida (`http://` o `https://` absoluta), `PUT /api/configuracion` la valida y la persiste en `config.json`.
- **CA3:** Una URL inválida muestra un error en español y no reemplaza la configuración vigente.
- **CA4:** El cambio aplica de inmediato a las siguientes consultas (`/api/estado`, `/api/modelos`, `/api/ps`, `/api/chat`, detalle y detener) sin reiniciar el servidor, y actualiza el estado de conexión en la interfaz.

---

## RF-V2-03 · Defaults configurables, `keep_alive` y presets en `localStorage`

Los parámetros por defecto y presets reutilizables se guardan en `localStorage`, incluyendo `keep_alive`.

- **CA1:** Los ajustes editables son: `system` (texto libre), `temperature` (0 a 2 o vacío), `num_ctx` (entero ≥ 256 o vacío) y `keep_alive` (por defecto `"10m"`, p. ej. `"5m"`, `"10m"`, `"1h"`, `"0"`, `"-1"`).
- **CA2:** Si el usuario no definió defaults propios, `system` arranca con un prompt genérico de fábrica de un párrafo (editable y borrable por el usuario: `"Eres un asistente experto y preciso. Responde en español de forma clara, directa y estructurada, adaptando el detalle al nivel de la pregunta. Incluye ejemplos breves y concretos cuando ayuden a entender la solución; si falta contexto o no estás seguro de algo, indícalo en lugar de suponerlo."`), `temperature` y `num_ctx` arrancan vacíos (usa el default del modelo) y `keep_alive` arranca en `"10m"`.
- **CA3:** El usuario puede guardar su configuración actual como **valores por defecto** para nuevas sesiones/pestañas en `localStorage` y restablecer los defaults de fábrica cuando quiera.
- **CA4:** El usuario puede crear, aplicar, actualizar y eliminar **presets con nombre** en `localStorage` (`nombre`, `modelo` opcional, `system`, `temperature`, `num_ctx`, `keep_alive`).
- **CA5:** Cada envío a `POST /api/chat` incluye `keep_alive` cuando tenga valor configurado.

---

## RF-V2-04 · Detalles del modelo al seleccionarlo

Al elegir un modelo, el usuario puede consultar su ficha técnica sin salir del chat.

- **CA1:** Al seleccionar un modelo (o cambiarlo), se consulta `GET /api/modelos/detalle?nombre=<modelo>`.
- **CA2:** La respuesta expone familia, tamaño de parámetros, cuantización, formato, `context_length` y `capabilities` (y parámetros relevantes si Ollama los devuelve).
- **CA3:** La interfaz muestra estos detalles en la vista del chat/selector de modelo (ver [tareas-front.txt](tareas-front.txt)).
- **CA4:** Si Ollama falla o el modelo no existe, se muestra el error en español sin romper la charla en curso.

---

## RF-V2-05 · Recursos del PC y detener modelo en memoria

Desde `/configuracion` el usuario puede monitorear CPU/RAM del equipo y descargar modelos cargados en memoria.

- **CA1:** `GET /api/recursos` devuelve uso de **CPU (%)** y **RAM (usada, total y %)** tanto en Windows 11 como en CachyOS/Linux.
- **CA2:** `/configuracion` muestra CPU y RAM y permite actualizar los datos manualmente (sin bloquear el hilo de la UI).
- **CA3:** Junto a cada modelo listado en "Modelos en memoria" (`GET /api/ps`) hay un botón **Detener** que llama a `POST /api/modelos/detener` con `{ "model": "<nombre>" }`.
- **CA4:** El backend envía a Ollama `POST /api/generate` con `{ "model": "<nombre>", "keep_alive": 0 }` y la interfaz refresca la tabla de modelos en memoria tras completarse.
- **CA5:** La interfaz aclara de forma visible que detener descarga el modelo de la memoria (RAM/VRAM) y **no** lo borra del disco.

---

## RF-V2-06 · Exportar con título y cargar charlas `.md` usando fecha como ID

Las charlas guardadas en `<Documentos>/ollamaClient/` pueden volver a cargarse en el chat y actualizarse manteniendo un ID único basado en la fecha inicial.

- **CA1:** Al pulsar **Exportar**, se solicita un título en un modal. Si la charla ya fue guardada o cargada, el campo viene prellenado con su título actual (editable).
- **CA2:** El servidor asigna a una charla nueva un `id` con formato `yyyy-MM-dd_HH-mm-ss` (hora local; con sufijo `-2`, `-3` si ya existe otro archivo con ese segundo) y guarda `<id>_<slug-titulo>.md`.
- **CA3:** Si la petición incluye un `id` existente y el usuario conserva o cambia el título, el servidor guarda atómicamente el archivo actualizado bajo `<id>_<slug-nuevo>.md` y elimina el archivo anterior asociado a ese `id` si el nombre cambió. No se duplican archivos ni se usa base de datos.
- **CA4:** El contenido `.md` conserva el formato limpio (`## Usuario` / `## Asistente`, UTF-8 sin BOM, cercas balanceadas según `FIX-07`, sin metadata).
- **CA5:** `GET /api/charlas` lista los `.md` en `<Documentos>/ollamaClient/` (incluyendo archivos v1 `yyyy-MM-dd_HH-mm-ss.md` sin sufijo de título), ordenados del más reciente al más antiguo.
- **CA6:** `GET /api/charlas/{id}` parsea el archivo `.md` a turnos `user`/`assistant`, ignorando líneas `## Usuario` o `## Asistente` que estén dentro de un bloque de código abierto.
- **CA7:** Al seleccionar una charla de la lista en la barra lateral, si la charla actual tiene cambios sin guardar, se dispara el aviso de descarte (RF-11) antes de reemplazarla.

---

## RF-V2-07 · Edición de mensajes del usuario

El usuario puede corregir un mensaje enviado previamente y regenerar la conversación desde ese punto.

- **CA1:** Cada mensaje del usuario muestra la acción **Editar** cuando no hay una generación en curso (`!generando`).
- **CA2:** Al editar, el mensaje pasa a un campo de texto con **Guardar y reenviar** y **Cancelar** (y soporte de pegar multilínea).
- **CA3:** Si pulsa **Cancelar**, la charla queda exactamente como estaba.
- **CA4:** Si confirma con texto no vacío, se actualiza ese mensaje, se descartan los mensajes posteriores a él y se envía la charla resultante a Ollama en streaming usando el modelo y ajustes vigentes.
- **CA5:** No se permite confirmar un texto vacío o solo espacios.

---

## RF-V2-08 · Mejoras en copiar y pegar (usuario y asistente)

Copiar respuestas o fragmentos funciona sin truncar caracteres y pegar contenido largo es cómodo.

- **CA1:** Cada bloque de código tiene botón **Copiar** que copia el contenido íntegro del bloque, incluyendo comillas `"`, símbolos `< > &` y saltos de línea.
- **CA2:** Cada mensaje completo, tanto de **Usuario** como de **Asistente**, tiene botón **Copiar** que copia el texto limpio del turno (Markdown/texto original sin etiqueta de rol ni UI del botón).
- **CA3:** Cualquier acción de copiar muestra `"¡Copiado!"` durante ~1.5 s y maneja fallos de portapapeles sin lanzar errores no capturados.
- **CA4:** Pegar texto multilínea o código largo en el compositor principal o en el editor de mensaje conserva saltos de línea e indentación y reajusta automáticamente la altura del `textarea` hasta su tope con scroll interno.

---

## RF-V2-09 · Tiempo de respuesta discreto al final del mensaje del agente

Cada respuesta del asistente muestra cuánto tardó en generarse, sin contaminar la exportación.

- **CA1:** Al finalizar una respuesta del asistente, se muestra un texto muy pequeño al pie del mensaje con la duración formateada (ej. `1.8 s` o `1 m 12 s`).
- **CA2:** Si el chunk final de Ollama (`done: true`) incluye `total_duration` (nanosegundos), se usa ese valor; si la respuesta fue detenida antes (`RF-04`) o no viene el campo, se usa el tiempo medido en cliente.
- **CA3:** Las charlas cargadas desde `.md` (que no guardan metadata) no muestran tiempo inventado.
- **CA4:** El tiempo nunca se escribe en el archivo `.md` exportado.

---

## RF-V2-10 · Base v1 que se mantiene vigente

Siguen aplicando sin cambios respecto a v1:

- **CA1:** Selección y cambio de modelo a mitad de charla sin reiniciar el historial (RF-01, RF-03).
- **CA2:** Envío con `Enter`, salto de línea con `Shift+Enter`, streaming NDJSON y botón **Detener** con cancelación real en el servidor (RF-02, RF-04).
- **CA3:** Renderizado Markdown sanitizado con `DOMPurify`, resaltado de sintaxis y enlaces en pestaña nueva (RF-07).
- **CA4:** Aviso de charla sin exportar/guardar en **Nueva charla**, `F5` / `Ctrl+R`, cambio de charla desde historial y `beforeunload` (RF-11).
- **CA5:** Funcionamiento 100% offline sin CDN ni telemetría (RNF-04).
