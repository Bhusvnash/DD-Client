# Modelos con estado y ajustes visuales (pendiente de revisión)

Origen: `docs/ajustes_visuales.md`.

## Backend: `GET /api/modelos/estado`

- Une `/api/tags` (instalados) con `/api/ps` (en memoria) de Ollama, en paralelo.
- Orden: activos primero, luego por nombre (sin distinguir mayúsculas).
- Un modelo que `/api/ps` reporta pero `/api/tags` no lista también se incluye.
- Errores: igual que `/api/modelos` y `/api/ps` (`OllamaExcepcion` → `{ "error": "..." }`).

Respuesta (array):

| Campo | Tipo | Nota |
| --- | --- | --- |
| `nombre` | string | |
| `activo` | bool | true si está en memoria |
| `tamano` | long | bytes |
| `sizeVram` | long? | solo activos |
| `contextLength` | int? | solo activos |
| `expiraEn` | fecha? | solo activos |
| `familia`, `tamanoParametros`, `cuantizacion` | string? | desde `details` de `/api/tags` |

Archivos: `Models/DetalleModelo.cs` (`EstadoModelo`), `Services/OllamaApi.cs` (`ObtenerEstadoModelosAsync`), `Endpoints/OllamaEndpoints.cs` (`MapEstadoModelos`), test en `tests/OllamaClient.Tests/OllamaApiTests.cs`.

Detener sigue siendo `POST /api/modelos/detener`; el front solo lo ofrece para `activo: true`.

## Frontend: decisiones a revisar

- Paleta, fuentes (IBM Plex Mono cuerpo, Geist Pixel títulos, Share Tech Mono metadatos) y fondo `public/background.jpg` en `styles/app.css`.
- Amber de advertencias mapeado a arena `#9C947D`; errores en terracota `#A34E40`.
- Iconos: Phosphor (`@phosphor-icons/web`) reemplaza `bootstrap-icons`.
- Animaciones: librería `motion` (springs interrumpibles, `AnimatePresence`, `layout`).
- Sidebar: solo iconos, se expande con hover/foco como overlay; toggle para táctil.
- Presets: formulario de crear/editar en `PresetModal`.
- Rendimiento: tabla de todos los modelos con estado, filas reordenadas con animación.
