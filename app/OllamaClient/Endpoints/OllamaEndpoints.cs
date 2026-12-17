using System.Text.Json;
using OllamaClient.Models;
using OllamaClient.Services;

namespace OllamaClient.Endpoints;

/// <summary>
/// Rutas <c>/api</c> que usa el navegador.
/// </summary>
public static class OllamaEndpoints
{
	/// <summary>
	/// Registra estado, modelos instalados, modelos en memoria, detalle, detener y chat.
	/// </summary>
	public static IEndpointRouteBuilder MapOllamaEndpoints(this IEndpointRouteBuilder app)
	{
		MapEstado(app);
		MapModelos(app);
		MapCargados(app);
		MapEstadoModelos(app);
		MapDetalleModelo(app);
		MapDetenerModelo(app);
		MapChat(app);
		return app;
	}

	/// <summary>
	/// GET /api/estado. Dice si Ollama está activo, qué versión responde y la URL configurada.
	/// </summary>
	private static void MapEstado(IEndpointRouteBuilder app)
	{
		app.MapGet("/api/estado", (OllamaApi ollama, CancellationToken ct) =>
			ollama.ObtenerEstadoAsync(ct));
	}

	/// <summary>
	/// GET /api/modelos. Lista los modelos instalados en Ollama.
	/// </summary>
	private static void MapModelos(IEndpointRouteBuilder app)
	{
		app.MapGet("/api/modelos", async (OllamaApi ollama, CancellationToken ct) =>
		{
			try
			{
				var modelos = await ollama.ObtenerModelosAsync(ct);
				return Results.Ok(modelos);
			}
			catch (OllamaExcepcion ex)
			{
				return RespuestasApi.Error(ex.CodigoHttp, ex.Message);
			}
		});
	}

	/// <summary>
	/// GET /api/ps. Lista los modelos cargados en memoria.
	/// </summary>
	private static void MapCargados(IEndpointRouteBuilder app)
	{
		app.MapGet("/api/ps", async (OllamaApi ollama, CancellationToken ct) =>
		{
			try
			{
				var modelos = await ollama.ObtenerModelosEnMemoriaAsync(ct);
				return Results.Ok(modelos);
			}
			catch (OllamaExcepcion ex)
			{
				return RespuestasApi.Error(ex.CodigoHttp, ex.Message);
			}
		});
	}

	/// <summary>
	/// GET /api/modelos/estado. Todos los modelos instalados con su estado en memoria (activos primero).
	/// </summary>
	private static void MapEstadoModelos(IEndpointRouteBuilder app)
	{
		app.MapGet("/api/modelos/estado", async (OllamaApi ollama, CancellationToken ct) =>
		{
			try
			{
				var modelos = await ollama.ObtenerEstadoModelosAsync(ct);
				return Results.Ok(modelos);
			}
			catch (OllamaExcepcion ex)
			{
				return RespuestasApi.Error(ex.CodigoHttp, ex.Message);
			}
		});
	}

	/// <summary>
	/// GET /api/modelos/detalle?nombre=&lt;modelo&gt;. Devuelve la ficha técnica del modelo.
	/// </summary>
	private static void MapDetalleModelo(IEndpointRouteBuilder app)
	{
		app.MapGet("/api/modelos/detalle", async (string? nombre, OllamaApi ollama, CancellationToken ct) =>
		{
			if (string.IsNullOrWhiteSpace(nombre))
				return RespuestasApi.Error(StatusCodes.Status400BadRequest, "Indica el nombre del modelo.");

			try
			{
				var detalle = await ollama.ObtenerDetalleModeloAsync(nombre.Trim(), ct);
				return Results.Ok(detalle);
			}
			catch (OllamaExcepcion ex)
			{
				return RespuestasApi.Error(ex.CodigoHttp, ex.Message);
			}
		});
	}

	/// <summary>
	/// POST /api/modelos/detener. Descarga un modelo de memoria con keep_alive: 0.
	/// </summary>
	private static void MapDetenerModelo(IEndpointRouteBuilder app)
	{
		app.MapPost("/api/modelos/detener", DetenerModelo);
	}

	private static async Task DetenerModelo(
		HttpContext contexto,
		OllamaApi ollama,
		CancellationToken ct)
	{
		PeticionDetenerModelo? peticion;
		try
		{
			peticion = await contexto.Request.ReadFromJsonAsync<PeticionDetenerModelo>(ct);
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

		if (peticion is null || string.IsNullOrWhiteSpace(peticion.Model))
		{
			await RespuestasApi.EscribirErrorAsync(contexto, StatusCodes.Status400BadRequest, "Indica el modelo a detener.", ct);
			return;
		}

		var modelo = peticion.Model.Trim();
		try
		{
			await ollama.DetenerModeloAsync(modelo, ct);
			await contexto.Response.WriteAsJsonAsync(new RespuestaDetenerModelo(true, modelo), ct);
		}
		catch (OllamaExcepcion ex)
		{
			await RespuestasApi.EscribirErrorAsync(contexto, ex.CodigoHttp, ex.Message, ct);
		}
		catch (OperationCanceledException) when (ct.IsCancellationRequested)
		{
		}
	}

	/// <summary>
	/// POST /api/chat. Reenvía la charla a Ollama y copia el NDJSON al navegador.
	/// Si el navegador cierra la petición, se cancela la generación.
	/// </summary>
	private static void MapChat(IEndpointRouteBuilder app)
	{
		app.MapPost("/api/chat", TransmitirChat);
	}

	/// <summary>
	/// Valida la petición, abre el stream de Ollama y lo copia tal cual.
	/// Un fallo antes de empezar el stream responde <c>{ "error": "..." }</c>.
	/// </summary>
	private static async Task TransmitirChat(
		HttpContext contexto,
		OllamaApi ollama,
		CancellationToken ct)
	{
		PeticionChat? peticion;
		try
		{
			peticion = await contexto.Request.ReadFromJsonAsync<PeticionChat>(ct);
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

		if (string.IsNullOrWhiteSpace(peticion.Model))
		{
			await RespuestasApi.EscribirErrorAsync(contexto, StatusCodes.Status400BadRequest, "Indica qué modelo usar.", ct);
			return;
		}

		if (peticion.Messages is null || peticion.Messages.Count == 0)
		{
			await RespuestasApi.EscribirErrorAsync(contexto, StatusCodes.Status400BadRequest, "La charla no tiene mensajes.", ct);
			return;
		}

		HttpResponseMessage respuesta;
		try
		{
			respuesta = await ollama.EnviarChatAsync(peticion, ct);
		}
		catch (HttpRequestException)
		{
			await RespuestasApi.EscribirErrorAsync(contexto, StatusCodes.Status502BadGateway, "No se pudo conectar con Ollama.", ct);
			return;
		}
		catch (OperationCanceledException) when (ct.IsCancellationRequested)
		{
			return;
		}

		using (respuesta)
		{
			if (!respuesta.IsSuccessStatusCode)
			{
				var detalle = await OllamaApi.LeerErrorOllamaAsync(respuesta, ct);
				if (ct.IsCancellationRequested)
					return;

				await RespuestasApi.EscribirErrorAsync(
					contexto,
					StatusCodes.Status502BadGateway,
					detalle ?? $"Ollama rechazó el chat ({(int)respuesta.StatusCode}).",
					ct);
				return;
			}

			contexto.Response.ContentType = "application/x-ndjson";
			await using var cuerpo = await respuesta.Content.ReadAsStreamAsync(ct);
			try
			{
				await cuerpo.CopyToAsync(contexto.Response.Body, ct);
			}
			catch (OperationCanceledException) when (ct.IsCancellationRequested)
			{
				// El navegador pulsó Detener: la copia se corta y Ollama deja de generar.
			}
		}
	}
}
