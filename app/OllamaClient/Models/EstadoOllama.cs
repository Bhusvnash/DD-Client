namespace OllamaClient.Models;

/// <summary>
/// Cuerpo de <c>GET /api/estado</c>.
/// </summary>
public sealed record EstadoOllama(string Ollama, string? Version, string BaseUrl, string? Detalle);
