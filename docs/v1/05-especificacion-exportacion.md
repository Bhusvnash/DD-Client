# 05 · Especificación de la exportación (RF-09)

## Resumen

La charla completa se guarda como un archivo `.md` dentro de la carpeta `ollamaClient` de los **documentos reales del sistema**, con nombre basado en fecha y hora y **sin metadata**.

## Validaciones previas

- Debe haber al menos un mensaje con texto (no solo espacios). Si no, el botón está deshabilitado y el servidor responde 400 si se llama igualmente.
- Los roles válidos son `user` y `assistant`. El system prompt no se exporta.

## Carpeta de destino

`<Documentos del sistema>/ollamaClient/`

| SO | Cómo se resuelve |
|---|---|
| **Windows 11** | Carpeta Documentos real del usuario (`Environment.GetFolderPath(SpecialFolder.MyDocuments)`), que respeta la redirección de OneDrive si existe |
| **CachyOS / Linux** | Se lee `XDG_DOCUMENTS_DIR` de `~/.config/user-dirs.dirs` (o `xdg-user-dir DOCUMENTS`); si no existe, `~/Documents`. Así funciona aunque el sistema esté en español (`~/Documentos`) |

- Si `ollamaClient` no existe, se crea.
- Verifica la resolución real en cada SO durante la prueba de humo de `07-entorno-de-desarrollo.md`.

## Nombre del archivo

`yyyy-MM-dd_HH-mm-ss.md`, con la hora local. Ejemplo: `2026-11-14_19-30-12.md`.

- Se usan guiones en la hora porque `:` no es válido en nombres de archivo de Windows.
- Si el archivo ya existe, se agrega sufijo `_2`, `_3`… Nunca se sobrescribe.

## Contenido

Sin encabezado, sin título, sin fecha, sin modelo, sin parámetros. Solo los mensajes, en orden:

- Cada mensaje del usuario: `## Usuario`, línea en blanco, el texto.
- Cada respuesta del asistente: `## Asistente`, línea en blanco, el texto.
- Una línea en blanco entre mensajes. El archivo termina con un único salto de línea.
- Codificación **UTF-8 sin BOM**; saltos de línea `\n`.

### Reglas

1. **Texto tal cual**: el contenido del modelo se inserta sin reescribirlo.
2. **Mensajes sin texto** (vacíos o solo espacios) se omiten. Si el usuario detuvo la respuesta antes del primer token, ese mensaje del asistente no aparece.
3. **Respuestas detenidas** (RF-04) se exportan con lo generado hasta ese momento.
4. **Bloques de código sin cerrar**: si un mensaje tiene un número impar de cercas de código (```` ``` ````), por ejemplo porque se detuvo la respuesta a medias, se agrega un cierre al final de ese mensaje. Sin esto, el bloque abierto se tragaría los mensajes siguientes al leer el `.md`.
5. Los encabezados que el propio modelo escriba dentro de su respuesta no se modifican.

### Ejemplo de salida

````markdown
## Usuario

¿Cómo leo un archivo línea por línea en C#?

## Asistente

Puedes usar `File.ReadLines`, que lee de forma perezosa:

```csharp
foreach (var linea in File.ReadLines("datos.txt"))
{
    Console.WriteLine(linea);
}
```

## Usuario

¿Y si el archivo es enorme?

## Asistente

Justamente por eso `ReadLines` es mejor que `ReadAllLines`: no carga todo en memoria.
````

## Modal de confirmación

Tras guardar, se abre un modal de la SPA (React) con:

- Título: **Charla exportada**.
- Mensaje: "Se guardó en:".
- Un campo de solo lectura con la **ruta completa** del archivo, seleccionable.
- Botón **Copiar ruta** (confirma con "¡Copiado!") y botón **Cerrar**.

No se abre el archivo ni la carpeta automáticamente.

## Errores

| Situación | Respuesta |
|---|---|
| Charla sin texto | 400 · "No hay texto para exportar." |
| Cuerpo mayor al límite (50 MB) | 413 · "La charla es demasiado grande para exportar." |
| Sin permisos / disco lleno / ruta inválida | 500 · "No se pudo guardar el archivo: <motivo>" |

Se escribe primero a un archivo temporal en la misma carpeta y luego se renombra, para no dejar archivos a medias si algo falla.

## Criterios de aceptación (base para tus pruebas)

- **Formato:** el archivo tiene la estructura `## Usuario` / `## Asistente`, UTF-8, sin metadata, y los bloques de código quedan balanceados.
- **Texto presente:** el contenido no está vacío y coincide con lo que se vio en pantalla (incluida una respuesta detenida).
- **Volumen:** una charla de ≥ 200 mensajes o ≥ 1 MB se exporta completa (RNF-07).
- **Ubicación y nombre:** el archivo está en `<Documentos>/ollamaClient/` y el nombre cumple `yyyy-MM-dd_HH-mm-ss.md`.
- **Modal:** la ruta mostrada coincide con la ruta real del archivo.
