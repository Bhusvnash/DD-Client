# 07 · Preparar el entorno de desarrollo (paso a paso)

Versiones verificadas el 14-nov-2026: **.NET 10 (LTS)**, soporte hasta el 14-nov-2028. Los comandos de shell funcionan en bash, fish y zsh; en Windows usa PowerShell.

> Los fragmentos de código de este documento **no se compilaron al prepararlo** (el entorno donde se redactó no tiene .NET). Si algo falla, copia el error y lo corregimos.

---

## 0. Requisitos previos

- Ollama instalado y **al menos un modelo descargado**.
- Un navegador actual (Firefox, Chrome o Edge).
- Git.

## 1. Verificar Ollama

### CachyOS

```
ollama --version
systemctl status ollama
curl http://127.0.0.1:11434/api/version
ollama list
```

- Si el servicio existe pero está detenido: `systemctl start ollama` (puede pedirte autorización).
- Si `ollama list` sale vacío: `ollama pull <modelo>`.
- Si no sabes cómo se llama el servicio: `systemctl list-unit-files | grep -i ollama`.

### Windows 11 (PowerShell)

```
ollama --version
curl.exe http://127.0.0.1:11434/api/version
ollama list
```

- Usa `curl.exe` (con `.exe`) porque `curl` en PowerShell es un alias de otra cosa.
- Si no responde, abre la aplicación de Ollama o ejecuta `ollama serve` en otra terminal.

**Listo cuando:** `/api/version` devuelve un JSON con la versión y `ollama list` muestra al menos un modelo.

## 2. Instalar el SDK de .NET 10

### CachyOS

```
sudo pacman -S --needed dotnet-sdk aspnet-runtime aspnet-targeting-pack
dotnet --info
```

- En los repositorios de Arch el paquete `dotnet-sdk` sigue la última versión de .NET (hoy la 10.0).
- Hace falta `aspnet-runtime` para apps web; sin él verás errores como "libhostfxr.so could not be found" o que no se encuentra el framework `Microsoft.AspNetCore.App`.
- Los paquetes de Arch no envían telemetría.

### Windows 11 (PowerShell)

```
winget install --id Microsoft.DotNet.SDK.10 --exact
```

- Cierra y abre la terminal para refrescar el `PATH` y luego ejecuta `dotnet --info`.

**Listo cuando:** `dotnet --info` muestra un SDK `10.0.x`.

## 3. Elegir editor

| SO | Opción recomendada | Notas |
|---|---|---|
| Windows 11 | **Visual Studio 2026** con la carga de trabajo "ASP.NET y desarrollo web" | Trae el SDK de .NET 10 integrado |
| CachyOS | **VS Code** con la extensión C# Dev Kit, o **JetBrains Rider** | El C# Dev Kit exige la build oficial de Microsoft de VS Code; la build "Code - OSS" de los repos puede no admitirlo |

También sirve cualquier editor + terminal: el proyecto se compila y ejecuta solo con `dotnet`.

## 4. Dónde está el código

El repositorio ya no usa `src/OllamaClient` ni páginas HTML sueltas. La estructura vigente está en `06-arquitectura-y-api.md`. Resumen:

| Carpeta | Qué es |
| --- | --- |
| `app/OllamaClient` | Servidor ASP.NET Core. Solución: `OllamaClient.slnx` |
| `frontend` | SPA en React 19 + Vite. El build sale en `app/OllamaClient/wwwroot` |
| `legacy/front-vanilla` | Front anterior (Bootstrap + JS). No se sirve |
| `docs` | Requisitos |

Hace falta **Node.js** (el que traiga npm) para el front. No hace falta para ejecutar un zip ya publicado.

## 5. Front: React y Vite (sin CDN)

Las librerías del navegador (React y, cuando se añadan, marked, DOMPurify y highlight.js) se instalan con npm y Vite las mete en el build. No se descargan a mano en `wwwroot/lib`.

```
cd frontend
npm install
npm run dev
```

`npm run dev` abre Vite en `http://127.0.0.1:5173`. En otra terminal, el API:

```
dotnet run --project app/OllamaClient
```

El proxy de Vite debe apuntar `/api` a `http://127.0.0.1:5750` (ver `10-pendientes-v1.md`, M-1: hoy `vite.config.js` solo fija `outDir`).

Para dejar la SPA lista para el servidor:

```
cd frontend
npm run build
```

Eso vacía `app/OllamaClient/wwwroot` y escribe ahí `index.html` y `assets/`. No edites `wwwroot` a mano.

**Listo cuando:** con los dos procesos en marcha, `http://127.0.0.1:5173` carga la SPA y `http://127.0.0.1:5750/api/modelos` devuelve los modelos de Ollama.

## 6. Prueba de humo del API

El servidor ya expone `/api/modelos`. Desde la raíz:

```
dotnet run --project app/OllamaClient
```

Abre `http://127.0.0.1:5750/api/modelos`. **Si ves el JSON de tus modelos, el API está listo.** La página de chat en el puerto 5750 aparece después de `npm run build`.

Comprobaciones extra:

- Detén Ollama y vuelve a pedir `/api/modelos`: debe fallar la llamada a Ollama (la lógica de RF-10 todavía no está cerrada).
- Carpeta de documentos (RF-09): en Linux `xdg-user-dir DOCUMENTS`; en Windows `[Environment]::GetFolderPath('MyDocuments')`.

## 7. Flujo de trabajo diario

| Acción | Comando |
|---|---|
| API con recarga automática | `dotnet watch run --project app/OllamaClient` |
| Front con recarga | `npm run dev` dentro de `frontend` |
| Compilar el servidor | `dotnet build app/OllamaClient` |
| Build del front hacia `wwwroot` | `npm run build` dentro de `frontend` |
| Publicar para tu SO | ver `08-build-y-publicacion.md` |

- Los cambios de React se ven en el puerto de Vite. `wwwroot` solo cambia al hacer build.
- Como la charla vive en memoria de la SPA, **cada recarga del navegador borra la charla**.

## 8. Problemas comunes

| Síntoma | Causa probable | Solución |
|---|---|---|
| `libhostfxr.so could not be found` o falta `Microsoft.AspNetCore.App` (CachyOS) | Falta el runtime web | `sudo pacman -S aspnet-runtime` |
| `dotnet` no se reconoce (Windows) | La terminal no refrescó el `PATH` | Cierra y abre la terminal |
| "Address already in use" | El puerto 5750 está ocupado | Cierra el otro proceso o cambia la constante del puerto |
| `/api/modelos` da error | Ollama apagado o URL incorrecta | Repite el paso 1 |
| La SPA no llama al API en desarrollo | Falta el proxy de Vite hacia el puerto 5750 | Revisa `frontend/vite.config.js` |
| `wwwroot` se vació | `npm run build` usa `emptyOutDir: true` | Normal: esa carpeta es salida generada |

## 9. Checklist final

- [X] `ollama list` muestra al menos un modelo.
- [X] `dotnet --info` muestra SDK 10.0.x.
- [x] El repositorio existe con la estructura de `06-arquitectura-y-api.md` (`app/`, `frontend/`, `legacy/front-vanilla/`).
- [x] `frontend/` tiene React 19 y Vite; `npm run build` escribe en `app/OllamaClient/wwwroot`.
- [x] `http://127.0.0.1:5750/api/modelos` muestra tus modelos.
- [ ] Conoces la carpeta de documentos real de tu sistema.

Siguiente paso natural: portar el chat (RF-01 y RF-02) a `frontend/src`, usando `legacy/front-vanilla` como referencia de comportamiento.
