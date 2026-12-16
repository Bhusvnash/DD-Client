namespace OllamaClient.Models;

/// <summary>
/// Cuerpo de <c>GET /api/estado</c>.
/// </summary>
public record EstadoOllama(string Ollama, string? Version, string? Detalle);
