# Cliente web para Ollama — Documentación

Un chat local para conversar con los modelos de Ollama desde el navegador, con selección de modelo, streaming, Markdown y exportación/carga de charlas `.md`. Servidor en **C# (.NET 10 Minimal API)** y frontend SPA en **React 19 + Vite** para **CachyOS (Linux x64)** y **Windows 11 x64**.

---

## v2 (MVP oficial orientado a bajos recursos)

| Archivo | Contenido |
| --- | --- |
| [01-alcance-y-fixes.md](v2/01-alcance-y-fixes.md) | Alcance de v2, decisiones sin DB y fixes heredados de v1 (`FIX-01` a `FIX-15`) |
| [02-requisitos-funcionales.md](v2/02-requisitos-funcionales.md) | Requisitos funcionales v2 (`RF-V2-01` a `RF-V2-10`) con criterios de aceptación |
| [03-arquitectura-api-y-pruebas.md](v2/03-arquitectura-api-y-pruebas.md) | Cambios de backend, contratos `/api/*`, formato `.md` con ID por fecha y pruebas unitarias |
| [tareas-front.txt](v2/tareas-front.txt) | Checklist y contratos de entrega para el agente de frontend React |

---

## v1 (referencia histórica)

Fecha del documento original: 14-nov-2026.

| Archivo | Contenido |
| --- | --- |
| [01-vision-y-decisiones.md](v1/01-vision-y-decisiones.md) | Alcance, decisión de lenguaje y stack, y supuestos iniciales |
| [02-requisitos-funcionales.md](v1/02-requisitos-funcionales.md) | RF-01 a RF-12 con criterios de aceptación |
| [03-requisitos-no-funcionales.md](v1/03-requisitos-no-funcionales.md) | RNF-01 a RNF-08 (seguridad, plataformas, rendimiento, licencia) |
| [04-casos-de-uso.md](v1/04-casos-de-uso.md) | CU-01 a CU-09 con flujo principal y alternos |
| [05-especificacion-exportacion.md](v1/05-especificacion-exportacion.md) | Especificación v1 de exportación (RF-09) |
| [06-arquitectura-y-api.md](v1/06-arquitectura-y-api.md) | Componentes y endpoints v1 |
| [07-entorno-de-desarrollo.md](v1/07-entorno-de-desarrollo.md) | Paso a paso para preparar el entorno en CachyOS y Windows 11 |
| [08-build-y-publicacion.md](v1/08-build-y-publicacion.md) | Compilar para Windows y Linux, empaquetar, publicar en GitHub |
| [09-tareas-futuras.md](v1/09-tareas-futuras.md) | Ideas futuras planteadas en v1 |
| [10-pendientes-v1.md](v1/10-pendientes-v1.md) | Lista de pendientes de cierre de v1 |

### Reglas base de v1

- **Interfaz:** página web local, en español, solo texto.
- **Plataformas:** solo CachyOS y Windows 11.
- **Proyecto:** público en GitHub, sin fines de lucro.

### Orden de lectura sugerido (v1)

1. `v1/01` para entender el porqué.
2. `v1/02` a `v1/05` para saber qué se construyó en v1.
3. `v1/06` para ver cómo encajaba.
4. `v1/07` para preparar el entorno.

---

## Compilación y publicación (según [v1/08-build-y-publicacion.md](v1/08-build-y-publicacion.md))

### 1. Compilar (desde la raíz del repo)

Primero compilar el frontend (`cd frontend && npm ci && npm run build && cd ..`), luego publicar un ejecutable **autocontenido** (lleva .NET dentro) en un solo archivo por SO:

**Windows:**

```powershell
dotnet publish app\OllamaClient -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -o dist/win-x64
```

**Linux:**

```bash
dotnet publish app/OllamaClient -c Release -r linux-x64 --self-contained true -p:PublishSingleFile=true -o dist/linux-x64
```

**No uses** `PublishTrimmed` ni AOT si el JSON usa reflexión.

Resultado esperado:

- `dist/win-x64/OllamaClient.exe` + carpeta `wwwroot/`
- `dist/linux-x64/OllamaClient` + carpeta `wwwroot/`

`wwwroot` va **junto** al ejecutable, no dentro. Por eso se reparte en un zip.

### 2. Empaquetar en zip

**Windows (PowerShell):**

```powershell
Compress-Archive -Path dist\win-x64 -DestinationPath dist\OllamaClient-v1.0.0-win-x64.zip
```

**Linux:**

```bash
cd dist
zip -r OllamaClient-v1.0.0-linux-x64.zip linux-x64
```

Nombre sugerido: `OllamaClient-vX.Y.Z-<so>-x64.zip`.

### 3. Probar la release (manual)

1. **Linux:** descomprimir → `chmod +x OllamaClient` → ejecutarlo desde **otra carpeta** (p. ej. `~`) para comprobar que encuentra `wwwroot`.
2. **Windows 11:** descomprimir → abrir `OllamaClient.exe`. Si sale SmartScreen (exe sin firmar): *Más información → Ejecutar de todas formas*.
3. En ambos: abrir `http://127.0.0.1:5750`, chatear, exportar y revisar el `.md` en Documentos.

### 4. Publicar en GitHub

1. Repo público con `README.md`, `LICENSE` (MIT) y `.gitignore`.
2. `README.md` en español: qué es, requisitos (Ollama + un modelo), descarga, cómo ejecutarlo, dónde se guardan las exportaciones y limitaciones.
3. Crear release con etiqueta `v1.0.0` y adjuntar los dos zips (desde la web de GitHub o con `gh release create v1.0.0 dist/*.zip`).
4. En limitaciones, mencionar RF-11 (aviso al cerrar pestaña = diálogo nativo del navegador).
