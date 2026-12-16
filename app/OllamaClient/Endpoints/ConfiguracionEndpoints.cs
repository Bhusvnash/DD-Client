using System.Text.Json;
using OllamaClient.Models;
using OllamaClient.Services;

namespace OllamaClient.Endpoints;

/// <summary>
/// Rutas <c>/api/configuracion</c> para consultar y actualizar la URL de Ollama.
/// </summary>
public static class ConfiguracionEndpoints
{
	public static IEndpointRouteBuilder MapConfiguracionEndpoints(this IEndpointRouteBuilder app)
	{
		app.MapGet("/api/configuracion", Obtener);
		app.MapPut("/api/configuracion", Actualizar);
		return app;
	}

	private static IResult Obtener(ConfiguracionLocal config) =>
		Results.Ok(new ConfiguracionOllama(config.ObtenerUrlBase()));

	private static async Task Actualizar(HttpContext contexto, ConfiguracionLocal config, CancellationToken ct)
	{
		ConfiguracionOllama? peticion;
		try
		{
			peticion = await contexto.Request.ReadFromJsonAsync<ConfiguracionOllama>(ct);
		}
		catch (Exception ex) when (ex is JsonException or BadHttpRequestException)
		{
			await RespuestasApi.EscribirErrorAsync(contexto, StatusCodes.Status400BadRequest, "El cuerpo de la petición no es válido.", ct);
			return;
		}
		catch (OperationCanceledException) when (ct.IsCancellationRequested)
		{
			return;
		}

		if (peticion is null)
		{
			await RespuestasApi.EscribirErrorAsync(contexto, StatusCodes.Status400BadRequest, "El cuerpo de la petición no es válido.", ct);
			return;
		}

		try
		{
			var guardada = await config.GuardarUrlBaseAsync(peticion.OllamaBaseUrl, ct);
			await contexto.Response.WriteAsJsonAsync(new ConfiguracionOllama(guardada), ct);
		}
		catch (OperationCanceledException) when (ct.IsCancellationRequested)
		{
		}
		catch (ArgumentException ex)
		{
			await RespuestasApi.EscribirErrorAsync(contexto, StatusCodes.Status400BadRequest, ex.Message, ct);
		}
		catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
		{
			await RespuestasApi.EscribirErrorAsync(contexto, StatusCodes.Status500InternalServerError, $"No se pudo guardar la configuración: {ex.Message}", ct);
		}
	}
}
