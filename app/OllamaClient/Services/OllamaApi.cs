using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Http;
using OllamaClient.Models;

namespace OllamaClient.Services;

/// <summary>
/// Excepción lanzada cuando Ollama no responde o devuelve un error HTTP.
/// </summary>
public class OllamaExcepcion(string mensaje, int codigoHttp = StatusCodes.Status502BadGateway) : Exception(mensaje)
{
		public int CodigoHttp { get; } = codigoHttp;
}

/// <summary>
/// Llamadas HTTP a la API de Ollama.
/// </summary>
/// <param name="http">Cliente con la URL base de Ollama.</param>
public class OllamaApi(HttpClient http)
{
	
		private record VersionRespuesta(string? Version);

		public async Task<EstadoOllama> ObtenerEstadoAsync(CancellationToken ct)
		{
				// El HttpClient no tiene timeout (lo necesita el streaming del chat),
				// así que cada llamada corta pone el suyo.
				using var limite = CancellationTokenSource.CreateLinkedTokenSource(ct);
				limite.CancelAfter(TimeSpan.FromSeconds(3));
				try
				{
						using var respuesta = await http.GetAsync("/api/version", limite.Token);

						if (!respuesta.IsSuccessStatusCode)
								return new("inactivo", null, $"Ollama respondió con el código {(int)respuesta.StatusCode}.");

						var datos = await respuesta.Content.ReadFromJsonAsync<VersionRespuesta>(limite.Token);
						return new("activo", datos?.Version, null);
				}
				catch (HttpRequestException)
				{
						return new("inactivo", null, $"No se pudo conectar con Ollama en {http.BaseAddress}.");
				}
				catch (JsonException)
				{
						return new("inactivo", null, "La respuesta de Ollama no es válida.");
				}
				catch (OperationCanceledException) when (!ct.IsCancellationRequested)
				{
						// Se canceló por nuestro límite de 3 s, no porque el navegador se fue.
						return new("inactivo", null, "Ollama no respondió a tiempo.");
				}
		}

		public async Task<List<Modelo>> ObtenerModelosAsync(CancellationToken ct)
		{
				using var limite = CancellationTokenSource.CreateLinkedTokenSource(ct);
				limite.CancelAfter(TimeSpan.FromSeconds(3));
				try
				{
						using var respuesta = await http.GetAsync("/api/tags", limite.Token);
						if (!respuesta.IsSuccessStatusCode)
								throw new OllamaExcepcion($"Ollama respondió con el código {(int)respuesta.StatusCode}.", StatusCodes.Status502BadGateway);

						// /api/tags devuelve { "models": [ ... ] }, no un array en la raíz.
						var datos = await respuesta.Content.ReadFromJsonAsync<RespuestaTags>(limite.Token);
						return datos?.Models ?? [];
				}
				catch (HttpRequestException)
				{
						throw new OllamaExcepcion("No se pudo conectar con Ollama.", StatusCodes.Status502BadGateway);
				}
				catch (JsonException)
				{
						throw new OllamaExcepcion("La respuesta de Ollama no es válida.", StatusCodes.Status502BadGateway);
				}
				catch (OperationCanceledException) when (!ct.IsCancellationRequested)
				{
						throw new OllamaExcepcion("Ollama no respondió a tiempo.", StatusCodes.Status504GatewayTimeout);
				}
		}
		public async Task<List<Modelo>> ObtenerModelosEnMemoriaAsync(CancellationToken ct)
		{
				using var limite = CancellationTokenSource.CreateLinkedTokenSource(ct);
				limite.CancelAfter(TimeSpan.FromSeconds(3));
				try
				{
						using var respuesta = await http.GetAsync("/api/ps", limite.Token);
						if (!respuesta.IsSuccessStatusCode)
								throw new OllamaExcepcion($"Ollama respondió con el código {(int)respuesta.StatusCode}.", StatusCodes.Status502BadGateway);

						var datos = await respuesta.Content.ReadFromJsonAsync<RespuestaTags>(limite.Token);
						return datos?.Models ?? [];
				}
				catch (HttpRequestException)
				{
						throw new OllamaExcepcion("No se pudo conectar con Ollama.", StatusCodes.Status502BadGateway);
				}
				catch (JsonException)
				{
						throw new OllamaExcepcion("La respuesta de Ollama no es válida.", StatusCodes.Status502BadGateway);
				}
				catch (OperationCanceledException) when (!ct.IsCancellationRequested)
				{
						throw new OllamaExcepcion("Ollama no respondió a tiempo.", StatusCodes.Status504GatewayTimeout);
				}
		}

		/// <summary>
		/// POST /api/chat. Arma <c>messages</c> como system (si viene) más el historial y deja el stream abierto.
		/// </summary>
		public Task<HttpResponseMessage> EnviarChatAsync(PeticionChat peticion, CancellationToken ct)
		{
				var mensajes = new List<MensajeChat>();
				if (!string.IsNullOrWhiteSpace(peticion.System))
						mensajes.Add(new MensajeChat("system", peticion.System));

				if (peticion.Messages is not null)
						mensajes.AddRange(peticion.Messages);

				var cuerpo = new PeticionChatOllama(peticion.Model!, mensajes, Stream: true, peticion.Options);
				var solicitud = new HttpRequestMessage(HttpMethod.Post, "/api/chat")
				{
						Content = JsonContent.Create(cuerpo)
				};

				return http.SendAsync(solicitud, HttpCompletionOption.ResponseHeadersRead, ct);
		}

		/// <summary>
		/// Cuerpo que consume <c>POST /api/chat</c> de Ollama. <c>options</c> se omite si el navegador no envió parámetros.
		/// </summary>
		private sealed record PeticionChatOllama(
				string Model,
				List<MensajeChat> Messages,
				bool Stream,
				[property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
				OpcionesChat? Options);
}
