using OllamaClient.Models;
using OllamaClient.Services;

namespace OllamaClient.Endpoints;

/// <summary>
/// Rutas <c>/api</c> que usa el navegador.
/// </summary>
public static class OllamaEndpoints
{
		/// <summary>
		/// Registra estado, modelos instalados, modelos en memoria y chat.
		/// </summary>
		public static IEndpointRouteBuilder MapOllamaEndpoints(this IEndpointRouteBuilder app)
		{
				MapEstado(app);
				MapModelos(app);
				MapCargados(app);
				MapChat(app);
				return app;
		}
		/// <summary>
		/// GET /api/estado. Dice si Ollama está activo y qué versión responde.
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
								return Results.Json(new { error = ex.Message }, statusCode: ex.CodigoHttp);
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
								return Results.Json(new { error = ex.Message }, statusCode: ex.CodigoHttp);
						}
				});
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
				PeticionChat peticion,
				OllamaApi ollama,
				HttpContext contexto,
				CancellationToken ct)
		{
				if (string.IsNullOrWhiteSpace(peticion.Model))
				{
						await Error(contexto, StatusCodes.Status400BadRequest, "Indica qué modelo usar.", ct);
						return;
				}

				if (peticion.Messages is null || peticion.Messages.Count == 0)
				{
						await Error(contexto, StatusCodes.Status400BadRequest, "La charla no tiene mensajes.", ct);
						return;
				}

				HttpResponseMessage respuesta;
				try
				{
						respuesta = await ollama.EnviarChatAsync(peticion, ct);
				}
				catch (HttpRequestException)
				{
						await Error(contexto, StatusCodes.Status502BadGateway, "No se pudo conectar con Ollama.", ct);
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
								await Error(
										contexto,
										StatusCodes.Status502BadGateway,
										$"Ollama rechazó el chat ({(int)respuesta.StatusCode}).",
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

		/// <summary>
		/// Escribe un error JSON en español y el código HTTP indicado.
		/// </summary>
		private static Task Error(HttpContext contexto, int codigo, string mensaje, CancellationToken ct)
		{
				contexto.Response.StatusCode = codigo;
				return contexto.Response.WriteAsJsonAsync(new { error = mensaje }, ct);
		}
}
