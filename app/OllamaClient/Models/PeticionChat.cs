using System.Text.Json.Serialization;

namespace OllamaClient.Models;

/// <summary>
/// Cuerpo de <c>POST /api/chat</c> que envía la página.
/// </summary>
public sealed record PeticionChat(
	string? Model,
	string? System,
	List<MensajeChat>? Messages,
	OpcionesChat? Options,
	[property: JsonPropertyName("keep_alive")]
	string? KeepAlive = null);

/// <summary>
/// Un turno de la charla. El rol es <c>user</c> o <c>assistant</c>.
/// </summary>
public sealed record MensajeChat(string Role, string Content);

/// <summary>
/// Parámetros opcionales. Una propiedad nula significa que Ollama usa el valor del modelo.
/// </summary>
public sealed record OpcionesChat(
	[property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
	double? Temperature,
	[property: JsonPropertyName("num_ctx")]
	[property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
	int? NumCtx);
