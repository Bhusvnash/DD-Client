using System.Text.Json.Serialization;

namespace OllamaClient.Models;

/// <summary>
/// Cuerpo de <c>GET /api/tags</c> y <c>GET /api/ps</c>: <c>{ "models": [ ... ] }</c>.
/// </summary>
public record RespuestaTags(List<Modelo> Models);

public record Modelo(
		string Name,
		string Model,
		[property: JsonPropertyName("modified_at")]
		[property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
		DateTimeOffset? ModifiedAt,
		long Size,
		string Digest,
		DetallesModelo? Details,
		[property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
		List<string>? Capabilities,
		[property: JsonPropertyName("expires_at")]
		[property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
		DateTimeOffset? ExpiresAt,
		[property: JsonPropertyName("size_vram")]
		[property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
		long? SizeVram,
		[property: JsonPropertyName("context_length")]
		[property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
		int? ContextLength);

public record DetallesModelo(
		[property: JsonPropertyName("parent_model")] string? ParentModel,
		string? Format,
		string? Family,
		List<string>? Families,
		[property: JsonPropertyName("parameter_size")] string? ParameterSize,
		[property: JsonPropertyName("quantization_level")] string? QuantizationLevel,
		[property: JsonPropertyName("context_length")]
		[property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
		int? ContextLength,
		[property: JsonPropertyName("embedding_length")]
		[property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
		int? EmbeddingLength);
