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
/// Fila de <c>GET /api/modelos/estado</c>: modelo instalado con su estado en memoria.
/// Los datos de memoria (<c>SizeVram</c>, <c>ContextLength</c>, <c>ExpiraEn</c>) solo vienen si <c>Activo</c> es true.
/// </summary>
public sealed record EstadoModelo(
	string Nombre,
	bool Activo,
	long Tamano,
	long? SizeVram,
	int? ContextLength,
	DateTimeOffset? ExpiraEn,
	string? Familia,
	string? TamanoParametros,
	string? Cuantizacion);

/// <summary>
/// Cuerpo de <c>POST /api/modelos/detener</c>.
/// </summary>
public sealed record PeticionDetenerModelo(string? Model);

/// <summary>
/// Respuesta de <c>POST /api/modelos/detener</c>.
/// </summary>
public sealed record RespuestaDetenerModelo(bool Detenido, string Model);
