using System.Text.Json;
using Microsoft.AspNetCore.Http.Features;
using OllamaClient.Models;
using OllamaClient.Services;

namespace OllamaClient.Endpoints;

/// <summary>
/// Rutas para exportar, listar y cargar charlas Markdown.
/// </summary>
public static class ExportacionEndpoints
{
	/// <summary>
	/// Sube el tope de Kestrel solo en <c>POST /api/exportar</c> (el de por defecto son 30 MB, por debajo de los 50 MB).
	/// </summary>
	public static WebApplication UseLimiteExportacion(this WebApplication app)
	{
		app.Use(async (contexto, siguiente) =>
		{
			if (!EsExportar(contexto.Request))
			{
				await siguiente(contexto);
				return;
			}

			var exportacion = contexto.RequestServices.GetRequiredService<Exportacion>();
			var tope = contexto.Features.Get<IHttpMaxRequestBodySizeFeature>();
			if (tope is { IsReadOnly: false })
				tope.MaxRequestBodySize = exportacion.LimiteBytes;

			if (contexto.Request.ContentLength is long bytes && bytes > exportacion.LimiteBytes)
			{
				await RespuestasApi.EscribirErrorAsync(contexto, StatusCodes.Status413PayloadTooLarge, "La charla es demasiado grande para exportar.", contexto.RequestAborted);
				return;
			}

			try
			{
				await siguiente(contexto);
			}
			catch (BadHttpRequestException ex) when (
				ex.StatusCode == StatusCodes.Status413PayloadTooLarge && !contexto.Response.HasStarted)
			{
				await RespuestasApi.EscribirErrorAsync(contexto, StatusCodes.Status413PayloadTooLarge, "La charla es demasiado grande para exportar.", contexto.RequestAborted);
			}
		});

		return app;
	}

	public static IEndpointRouteBuilder MapExportacionEndpoints(this IEndpointRouteBuilder app)
	{
		app.MapPost("/api/exportar", Exportar);
		app.MapGet("/api/charlas", Listar);
		app.MapGet("/api/charlas/{id}", ObtenerPorId);
		return app;
	}

	private static async Task Exportar(HttpContext contexto, Exportacion exportacion, CancellationToken ct)
	{
		PeticionExportar? peticion;
		try
		{
			peticion = await contexto.Request.ReadFromJsonAsync<PeticionExportar>(ct);
		}
		catch (JsonException)
		{
			await RespuestasApi.EscribirErrorAsync(contexto, StatusCodes.Status400BadRequest, "El cuerpo de la petición no es válido.", ct);
			return;
		}
		catch (BadHttpRequestException ex) when (ex.StatusCode == StatusCodes.Status413PayloadTooLarge)
		{
			await RespuestasApi.EscribirErrorAsync(contexto, StatusCodes.Status413PayloadTooLarge, "La charla es demasiado grande para exportar.", ct);
			return;
		}
		catch (BadHttpRequestException)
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

		if (string.IsNullOrWhiteSpace(peticion.Titulo))
		{
			await RespuestasApi.EscribirErrorAsync(contexto, StatusCodes.Status400BadRequest, "Indica un título para la charla.", ct);
			return;
		}

		if (!string.IsNullOrWhiteSpace(peticion.Id) && !Exportacion.EsIdValido(peticion.Id.Trim()))
		{
			await RespuestasApi.EscribirErrorAsync(contexto, StatusCodes.Status400BadRequest, "El identificador de la charla no es válido.", ct);
			return;
		}

		var markdown = exportacion.ArmarMarkdown(peticion.Messages);
		if (markdown is null)
		{
			await RespuestasApi.EscribirErrorAsync(contexto, StatusCodes.Status400BadRequest, "No hay texto para exportar.", ct);
			return;
		}

		try
		{
			var respuesta = await exportacion.GuardarAsync(markdown, peticion.Titulo, peticion.Id, ct);
			await contexto.Response.WriteAsJsonAsync(respuesta, ct);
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
			await RespuestasApi.EscribirErrorAsync(contexto, StatusCodes.Status500InternalServerError, $"No se pudo guardar el archivo: {ex.Message}", ct);
		}
	}

	private static IResult Listar(Exportacion exportacion)
	{
		try
		{
			return Results.Ok(exportacion.ListarCharlas());
		}
		catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
		{
			return RespuestasApi.Error(StatusCodes.Status500InternalServerError, $"No se pudieron listar las charlas: {ex.Message}");
		}
	}

	private static async Task<IResult> ObtenerPorId(string id, Exportacion exportacion, CancellationToken ct)
	{
		if (!Exportacion.EsIdValido(id))
			return RespuestasApi.Error(StatusCodes.Status400BadRequest, "El identificador de la charla no es válido.");

		try
		{
			var charla = await exportacion.CargarCharlaAsync(id, ct);
			return charla is null
				? RespuestasApi.Error(StatusCodes.Status404NotFound, "No se encontró la charla.")
				: Results.Ok(charla);
		}
		catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
		{
			return RespuestasApi.Error(StatusCodes.Status500InternalServerError, $"No se pudo leer la charla: {ex.Message}");
		}
	}

	private static bool EsExportar(HttpRequest peticion) =>
		HttpMethods.IsPost(peticion.Method)
		&& peticion.Path.Equals("/api/exportar", StringComparison.OrdinalIgnoreCase);
}
