using System.Text.Json;
using Microsoft.AspNetCore.Http.Features;
using OllamaClient.Models;
using OllamaClient.Services;

namespace OllamaClient.Endpoints;

/// <summary>
/// <c>POST /api/exportar</c>: guarda la charla como Markdown.
/// </summary>
public static class ExportacionEndpoints
{
		/// <summary>
		/// Sube el tope de Kestrel solo en esta ruta (el de por defecto son 30 MB, por debajo de los 50 MB).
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
								await Error(contexto, StatusCodes.Status413PayloadTooLarge, "La charla es demasiado grande para exportar.", contexto.RequestAborted);
								return;
						}

						try
						{
								await siguiente(contexto);
						}
						catch (BadHttpRequestException ex) when (
								ex.StatusCode == StatusCodes.Status413PayloadTooLarge && !contexto.Response.HasStarted)
						{
								await Error(contexto, StatusCodes.Status413PayloadTooLarge, "La charla es demasiado grande para exportar.", contexto.RequestAborted);
						}
				});

				return app;
		}

		public static IEndpointRouteBuilder MapExportacionEndpoints(this IEndpointRouteBuilder app)
		{
				app.MapPost("/api/exportar", Exportar);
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
						await Error(contexto, StatusCodes.Status400BadRequest, "El cuerpo de la petición no es válido.", ct);
						return;
				}
				catch (BadHttpRequestException ex) when (ex.StatusCode == StatusCodes.Status413PayloadTooLarge)
				{
						await Error(contexto, StatusCodes.Status413PayloadTooLarge, "La charla es demasiado grande para exportar.", ct);
						return;
				}
				catch (BadHttpRequestException)
				{
						await Error(contexto, StatusCodes.Status400BadRequest, "El cuerpo de la petición no es válido.", ct);
						return;
				}
				catch (OperationCanceledException) when (ct.IsCancellationRequested)
				{
						return;
				}

				var markdown = exportacion.ArmarMarkdown(peticion?.Messages);
				if (markdown is null)
				{
						await Error(contexto, StatusCodes.Status400BadRequest, "No hay texto para exportar.", ct);
						return;
				}

				try
				{
						var respuesta = await exportacion.GuardarAsync(markdown, ct);
						await contexto.Response.WriteAsJsonAsync(respuesta, ct);
				}
				catch (OperationCanceledException) when (ct.IsCancellationRequested)
				{
				}
				catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
				{
						await Error(contexto, StatusCodes.Status500InternalServerError, $"No se pudo guardar el archivo: {ex.Message}", ct);
				}
		}

		private static bool EsExportar(HttpRequest peticion) =>
				HttpMethods.IsPost(peticion.Method)
				&& peticion.Path.Equals("/api/exportar", StringComparison.OrdinalIgnoreCase);

		private static Task Error(HttpContext contexto, int codigo, string mensaje, CancellationToken ct)
		{
				contexto.Response.StatusCode = codigo;
				return contexto.Response.WriteAsJsonAsync(new { error = mensaje }, ct);
		}
}
