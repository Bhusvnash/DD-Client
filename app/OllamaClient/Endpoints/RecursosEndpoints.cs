using OllamaClient.Services;

namespace OllamaClient.Endpoints;

/// <summary>
/// Rutas <c>/api/recursos</c> para monitorear CPU y memoria RAM del equipo.
/// </summary>
public static class RecursosEndpoints
{
	public static IEndpointRouteBuilder MapRecursosEndpoints(this IEndpointRouteBuilder app)
	{
		app.MapGet("/api/recursos", Obtener);
		return app;
	}

	private static async Task Obtener(HttpContext contexto, RecursosSistema recursos, CancellationToken ct)
	{
		try
		{
			var info = await recursos.ObtenerAsync(ct);
			await contexto.Response.WriteAsJsonAsync(info, ct);
		}
		catch (OperationCanceledException) when (ct.IsCancellationRequested)
		{
		}
		catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or PlatformNotSupportedException)
		{
			await RespuestasApi.EscribirErrorAsync(
				contexto,
				StatusCodes.Status500InternalServerError,
				$"No se pudieron leer los recursos del sistema: {ex.Message}",
				ct);
		}
	}
}
