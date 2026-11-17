# 01 · Visión y decisiones

## Qué es

Una página web local para chatear con los modelos instalados en tu Ollama. Permite cambiar de modelo, ver la respuesta en streaming, ajustar el system prompt y parámetros en una página aparte, consultar qué modelos están cargados (`ollama ps`), y **exportar la charla completa a un archivo `.md`**.

## Alcance de la v1

**Dentro**

- Elegir modelo y **cambiarlo a mitad de charla**.
- Streaming de la respuesta y botón para **detenerla**.
- System prompt editable y parámetros `temperature` y `num_ctx`, en la ruta `/configuracion`.
- Consultar los modelos cargados en memoria (`ollama ps`).
- Render de markdown y bloques de código, con botón para copiar código.
- Exportar la charla completa a `.md` en la carpeta de documentos del sistema.
- Verificar que Ollama esté corriendo y arrancarlo si no lo está.
- Aviso cuando intentas descartar una charla sin exportar.

**Fuera** (por ahora)

- Imágenes y modelos multimodales (solo texto).
- Varias charlas a la vez, historial guardado, buscar en charlas.
- Ollama en otra máquina, cuentas, autenticación.
- macOS, ARM, móviles.
- Lo listado en `09-tareas-futuras.md`.

## Decisión de lenguaje y stack

**C# con .NET 10 (LTS) y ASP.NET Core Minimal API para el servidor; React 19 con Vite para la página.**

Argumentos del servidor:

1. **Compilación sencilla para dos sistemas.** `dotnet publish -r win-x64` y `-r linux-x64` generan una versión autocontenida para cada SO, sin que el usuario instale .NET. Se puede compilar ambas desde el mismo equipo.
2. **Escala bien.** Minimal API empieza con 10 líneas y crece a endpoints, servicios y SQLite (tarea futura) sin cambiar de tecnología.
3. **Streaming natural.** Ollama responde en NDJSON; `HttpClient` con `ResponseHeadersRead` permite leer línea a línea y reenviarla a la página.
4. **Dominas el stack**, así que el tiempo se va en el producto y no en pelear con herramientas.
5. **Soporte.** .NET 10 es LTS con soporte hasta el 14-nov-2028. .NET 8 y .NET 9 terminan soporte el 10-nov-2026, por eso no se usan.

Argumento del front: **el producto ya no cabe en dos HTML.**

La v1 tiene chat con streaming, detener la generación, markdown, copiar código, exportar, aviso de charla sin exportar, system prompt, parámetros y la lista de modelos en memoria. En JavaScript vanilla eso son dos páginas (`index.html` y `configuracion.html`) que se recargan al pasar de una a otra, y la charla hay que copiarla a `sessionStorage` solo para no perderla en ese salto (el front así está en `legacy/front-vanilla/`). Cada pantalla que se sume —presets (TF-03), recursos del equipo (TF-01), detener un modelo (TF-02)— repetiría ese arreglo.

React mantiene chat y configuración en la misma aplicación: cambiar de ruta no recarga y el estado de la charla sigue en memoria. Las pantallas nuevas son componentes bajo `frontend/src/pages` y `frontend/src/modules`. Vite compila eso a archivos estáticos en `wwwroot`; quien usa el zip no instala Node.

Alternativas descartadas:

| Opción                              | Por qué no                                                                                         |
| ----------------------------------- | -------------------------------------------------------------------------------------------------- |
| Página sola (sin servidor)          | El navegador no puede escribir en `Documentos/ollamaClient` y chocaría con CORS contra Ollama      |
| Python (FastAPI)                    | Empaquetar un ejecutable por SO es más frágil y pesado                                             |
| Node/Express                        | Obliga a instalar Node en cada máquina o a usar empaquetadores adicionales. Node aquí solo compila el front |
| HTML + Bootstrap + JavaScript vanilla | Sirvió para cerrar el primer front. No acompaña el crecimiento: cada vista nueva recarga el documento y reparte el estado entre archivos |

## Por qué un servidor local

La página necesita tres cosas que el navegador no puede hacer solo:

1. **Escribir el `.md`** en una carpeta del disco (RF-09).
2. **Hablar con Ollama sin CORS** (el servidor hace de intermediario).
3. **Arrancar Ollama** si está apagado (RF-10).

El servidor escucha solo en `127.0.0.1`; se abre `http://127.0.0.1:5750` en el navegador.

## Supuestos que tomé y debes confirmar

Los tomé para poder cerrar el documento. Cámbialos si no te cuadran.

| #   | SE ACEPTA                                                                                                                                    | Dónde impacta |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| 1   | Usar **.NET 10 LTS** (no 8 ni 9)                                                                                                             | 07, 08        |
| 2   | Puerto fijo **5750** (una constante, fácil de cambiar)                                                                                       | 06, 07        |
| 3   | Nombre del archivo con segundos para evitar choques: `yyyy-MM-dd_HH-mm-ss.md`                                                                | 05            |
| 4   | Se agrega un botón **"Nueva charla"** (necesario para tener un descarte controlado por la app)                                               | RF-11         |
| 5   | En Linux se arranca Ollama con `systemctl start ollama`; si falla por permisos, se intenta `ollama serve`                                    | RF-10         |
| 6   | Al cerrar la pestaña o usar el botón de recarga del navegador solo se puede mostrar el **diálogo nativo** del navegador (limitación técnica) | RF-11         |
| 7   | La publicación es un **zip por SO con el ejecutable + carpeta `wwwroot`** (no un único archivo)                                              | 08            |
| 8   | Rangos: `temperature` 0–2 y `num_ctx` entero ≥ 256                                                                                           | RF-06         |
| 9   | Licencia **MIT**                                                                                                                             | 08            |
| 10  | Objetivo de rendimiento: exportar ≥ 1 MB / 200 mensajes sin truncar; límite de cuerpo 50 MB                                                  | RNF-07        |
| 11  | El editor no está definido: la guía cubre VS Code en CachyOS y Visual Studio en Windows                                                      | 07            |
| 12  | El front es una **SPA en React 19 + Vite**, con rutas `/` y `/configuracion`. Node solo para desarrollar y compilar                        | 03, 06, 07, 08 |
