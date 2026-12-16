# DD-Client

> **Versión actual:** `v2.0.0` — MVP oficial orientado a bajos recursos.

Cliente web local para chatear con los modelos instalados en tu [Ollama](https://ollama.com). Permite elegir y cambiar de modelo, ver la respuesta en streaming, ajustar el system prompt y parámetros, renderizar markdown con bloques de código copiables, y exportar la charla completa a un archivo `.md`.

El servidor está hecho en **C# con .NET 10 y ASP.NET Core Minimal API**; el front es una **SPA en React 19 + Vite**. Solo escucha en `127.0.0.1:5750` — todo corre en tu máquina, sin cuentas ni conexión externa.

## Cómo ejecutar

### Requisitos

- [Ollama](https://ollama.com) instalado con al menos un modelo descargado (`ollama list`).
- [.NET 10 SDK](https://dotnet.microsoft.com/download).
- [Node.js](https://nodejs.org) (para compilar el front).
- Git.

### 1. Clonar el repositorio

```bash
git clone https://github.com/Bhusvnash/DD-Client.git
cd DD-Client
```

### 2. Instalar dependencias del front y compilar

```bash
cd frontend
npm install
npm run build
cd ..
```

### 3. Ejecutar el servidor

```bash
dotnet run --project app/OllamaClient
```

Abre [http://127.0.0.1:5750](http://127.0.0.1:5750) en tu navegador.

### Desarrollo (con recarga automática)

En una terminal:

```bash
dotnet watch run --project app/OllamaClient
```

En otra terminal:

```bash
cd frontend
npm run dev
```

El front de desarrollo corre en `http://127.0.0.1:5173`.

---

## Documentación

| Documento | Enlace |
|---|---|
| Visión y decisiones | [01-vision-y-decisiones.md](docs/01-vision-y-decisiones.md) |
| Requisitos funcionales | [02-requisitos-funcionales.md](docs/02-requisitos-funcionales.md) |
| Requisitos no funcionales | [03-requisitos-no-funcionales.md](docs/03-requisitos-no-funcionales.md) |
| Casos de uso | [04-casos-de-uso.md](docs/04-casos-de-uso.md) |
| Especificación de exportación | [05-especificacion-exportacion.md](docs/05-especificacion-exportacion.md) |
| Arquitectura y API | [06-arquitectura-y-api.md](docs/06-arquitectura-y-api.md) |
| Entorno de desarrollo | [07-entorno-de-desarrollo.md](docs/07-entorno-de-desarrollo.md) |
| Build y publicación | [08-build-y-publicacion.md](docs/08-build-y-publicacion.md) |
| Tareas futuras | [09-tareas-futuras.md](docs/09-tareas-futuras.md) |
| Pendientes v1 | [10-pendientes-v1.md](docs/10-pendientes-v1.md) |
| Estado | [Estado.md](docs/Estado.md) |
| Índice de docs | [README.md](docs/README.md) |
