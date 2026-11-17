# 04 · Casos de uso

Actor único: **Usuario** (la persona que usa la página). El sistema es el cliente (página + servidor local); Ollama es un servicio externo local.

---

## CU-01 · Chatear con un modelo

- **Requisitos:** RF-01, RF-02, RF-07
- **Precondición:** Ollama activo con al menos un modelo.
- **Flujo principal:**
  1. El usuario abre `http://127.0.0.1:5750`.
  2. Elige un modelo del selector.
  3. Escribe un mensaje y pulsa Enter.
  4. Ve la respuesta aparecer en streaming, con markdown renderizado.
- **Alternos:**
  - A1. No hay modelos instalados → aviso con `ollama pull` (RF-01).
  - A2. Ollama se cae a mitad de respuesta → error dentro de la respuesta, se conserva lo recibido (RF-02).

## CU-02 · Cambiar de modelo a mitad de charla

- **Requisitos:** RF-03
- **Flujo principal:**
  1. Con una charla en curso y sin generación activa, el usuario elige otro modelo.
  2. Envía un mensaje.
  3. El nuevo modelo responde teniendo todo el historial.
- **Alterno:** durante la generación el selector está deshabilitado.

## CU-03 · Detener una respuesta

- **Requisitos:** RF-04
- **Flujo principal:**
  1. Mientras el modelo responde, el usuario pulsa **Detener**.
  2. La respuesta parcial se conserva y Ollama deja de generar.
  3. El usuario puede enviar otro mensaje.

## CU-04 · Ajustar system prompt y parámetros

- **Requisitos:** RF-05, RF-06
- **Flujo principal:**
  1. Desde el chat, el usuario abre `/configuracion`.
  2. Escribe un system prompt y fija `temperature` y/o `num_ctx`.
  3. Vuelve al chat. La charla sigue ahí.
  4. Envía un mensaje; los ajustes aplican a esa y las siguientes respuestas.
- **Alterno:** valor fuera de rango → mensaje junto al campo y ese valor no se guarda. El chat sigue con el último valor válido.

## CU-05 · Copiar un bloque de código

- **Requisitos:** RF-07, RF-08
- **Flujo principal:**
  1. La respuesta incluye un bloque de código.
  2. El usuario pulsa **Copiar** en el bloque.
  3. El botón confirma "¡Copiado!" y el código queda en el portapapeles.

## CU-06 · Exportar la charla

- **Requisitos:** RF-09
- **Precondición:** hay al menos un mensaje con texto.
- **Flujo principal:**
  1. El usuario pulsa **Exportar**.
  2. El servidor guarda el `.md` en `Documentos/ollamaClient/`.
  3. Un modal muestra la ruta del archivo con un botón para copiarla.
- **Alternos:**
  - A1. Charla vacía → el botón está deshabilitado.
  - A2. Error al guardar → mensaje claro; no queda archivo parcial.

## CU-07 · Arranque y verificación de Ollama

- **Requisitos:** RF-10
- **Flujo principal:**
  1. El usuario inicia el cliente y abre la página.
  2. El servidor comprueba que Ollama responde.
  3. Si no responde, ejecuta el comando de inicio del SO y espera hasta 15 s.
  4. Ollama responde → la página carga la lista de modelos.
- **Alterno:** sigue sin responder → aviso con instrucciones y botón **Reintentar**.

## CU-08 · Descartar una charla sin exportar

- **Requisitos:** RF-11
- **Precondición:** hay una charla sin exportar.
- **Flujo principal:**
  1. El usuario pulsa **Nueva charla** o `F5` / `Ctrl+R`.
  2. Aparece el modal con **Cancelar**, **Exportar** y **Salir / Recargar**.
  3. Elige una opción:
     - Cancelar → vuelve a la charla.
     - Exportar → se exporta (CU-06) y vuelve a la charla.
     - Salir / Recargar → se descarta la charla y se continúa.
- **Alterno:** cierre de pestaña o botón de recarga del navegador → diálogo nativo del navegador (sin opción Exportar).

## CU-09 · Ver modelos cargados en memoria

- **Requisitos:** RF-12
- **Precondición:** Ollama activo.
- **Flujo principal:**
  1. El usuario abre `/configuracion`.
  2. Ve la lista equivalente a `ollama ps` (nombre, memoria, expiración).
  3. Pulsa **Actualizar** y la lista se vuelve a pedir.
- **Alternos:**
  - A1. Ningún modelo cargado → "No hay modelos cargados en memoria."
  - A2. Ollama no responde → mensaje de error, sin filas inventadas.
