namespace OllamaClient.Models;

/// <summary>
/// Ficha técnica de un modelo devuelta por <c>GET /api/modelos/detalle</c>.
/// </summary>
public sealed record DetalleModelo(
	string Nombre,
	string? Familia,
	List<string>? Familias,
	string? TamanoParametros,
	string? Cuantizacion,
	string? Formato,
	long? ContextLength,
	List<string>? Capabilities,
	string? Parametros);

/// <summary>
/// Cuerpo de <c>POST /api/modelos/detener</c>.
/// </summary>
public sealed record PeticionDetenerModelo(string? Model);

/// <summary>
/// Respuesta de <c>POST /api/modelos/detener</c>.
/// </summary>
public sealed record RespuestaDetenerModelo(bool Detenido, string Model);
