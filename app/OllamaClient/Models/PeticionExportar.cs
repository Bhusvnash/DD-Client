namespace OllamaClient.Models;

/// <summary>
/// Cuerpo de <c>POST /api/exportar</c>. Solo entran <c>user</c> y <c>assistant</c>.
/// </summary>
public sealed record PeticionExportar(string? Id, string? Titulo, List<MensajeChat>? Messages);

/// <summary>
/// Respuesta de <c>POST /api/exportar</c> con el archivo guardado.
/// </summary>
public sealed record RespuestaExportar(string Id, string Titulo, string Archivo, string Ruta, long Bytes);

/// <summary>
/// Resumen de una charla exportada devuelto por <c>GET /api/charlas</c>.
/// </summary>
public sealed record ResumenCharla(string Id, string Archivo, string Titulo, DateTimeOffset FechaModificacion, long Bytes);

/// <summary>
/// Charla completa reconstruida desde su archivo <c>.md</c> por <c>GET /api/charlas/{id}</c>.
/// </summary>
public sealed record CharlaCargada(string Id, string Archivo, string Titulo, List<MensajeChat> Messages);
