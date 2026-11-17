namespace OllamaClient.Models;

/// <summary>
/// Cuerpo de <c>POST /api/exportar</c>. Solo entran <c>user</c> y <c>assistant</c>.
/// </summary>
public record PeticionExportar(List<MensajeChat>? Messages);

/// <summary>
/// Ruta del <c>.md</c> que acaba de guardarse.
/// </summary>
public record RespuestaExportar(string Ruta, string Archivo, long Bytes);
