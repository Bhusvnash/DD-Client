# 09 · Tareas futuras

Ideas fuera de la v1. Las notas de diseño son preliminares y no comprometen a nada.

---

## TF-01 · Ver recursos del equipo

Los modelos cargados en memoria ya se consultan en v1 (ruta `/configuracion`, RF-12, equivalente a `ollama ps`).

Queda pendiente mostrar recursos del equipo (RAM y CPU) en esa misma página. Se leen de forma distinta en cada SO (Linux: `/proc`; Windows: contadores de rendimiento), así que conviene definir qué métricas se muestran antes de implementarlo.

- **Posible endpoint interno:** `GET /api/recursos`.

## TF-02 · Detener un modelo

Un botón para descargar un modelo de la memoria, junto a la lista de RF-12 en `/configuracion`.

- Ollama descarga un modelo con `POST /api/generate` enviando `{ "model": "<nombre>", "keep_alive": 0 }`. El equivalente en terminal es `ollama stop <modelo>`.
- **Posible endpoint interno:** `POST /api/modelos/detener`.
- Aclarar en la interfaz que "detener" libera memoria; no borra el modelo del disco.

## TF-03 · Guardar configuraciones de LLM con SQLite

Guardar y reutilizar **configuraciones** (no charlas): un "preset" con nombre.

- **Contenido de un preset:** nombre, modelo, system prompt, `temperature`, `num_ctx`.
- **Almacenamiento:** archivo SQLite en la carpeta de datos de la app (Linux: `~/.local/share/ollamaClient`; Windows: `%LOCALAPPDATA%\ollamaClient`).
- **Librería probable:** `Microsoft.Data.Sqlite`.
- **Impacto en lo existente:**
  - RNF-03 ("sin persistencia") se relaja solo para configuraciones; las charlas siguen sin guardarse.
  - Al publicar, verificar que las librerías nativas de SQLite se incluyan correctamente en ambos SO.
  - Nueva interfaz: selector de preset, "Guardar como…" y "Eliminar".
