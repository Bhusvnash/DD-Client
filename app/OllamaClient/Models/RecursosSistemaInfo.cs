namespace OllamaClient.Models;

/// <summary>
/// Uso actual de CPU y memoria RAM devuelto por <c>GET /api/recursos</c>.
/// </summary>
public sealed record RecursosSistemaInfo(
	double CpuPorcentaje,
	long RamUsadaBytes,
	long RamTotalBytes,
	double RamPorcentaje);
