using System.Net;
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
/// <param name="http">Cliente HTTP para consultar Ollama.</param>
/// <param name="configuracion">Configuración dinámica con la URL base vigente de Ollama.</param>
public class OllamaApi(HttpClient http, ConfiguracionLocal configuracion)
{
	private sealed record VersionRespuesta(string? Version);

	private Uri ConstruirUri(string ruta) => new($"{configuracion.ObtenerUrlBase()}{ruta}");

	public async Task<EstadoOllama> ObtenerEstadoAsync(CancellationToken ct)
	{
		var baseUrl = configuracion.ObtenerUrlBase();

		// El HttpClient no tiene timeout (lo necesita el streaming del chat),
		// así que cada llamada corta pone el suyo.
		using var limite = CancellationTokenSource.CreateLinkedTokenSource(ct);
		limite.CancelAfter(TimeSpan.FromSeconds(3));
		try
		{
			using var respuesta = await http.GetAsync(new Uri($"{baseUrl}/api/version"), limite.Token);

			if (!respuesta.IsSuccessStatusCode)
				return new("inactivo", null, baseUrl, $"Ollama respondió con el código {(int)respuesta.StatusCode}.");

			var datos = await respuesta.Content.ReadFromJsonAsync<VersionRespuesta>(limite.Token);
			return new("activo", datos?.Version, baseUrl, null);
		}
		catch (HttpRequestException)
		{
			return new("inactivo", null, baseUrl, $"No se pudo conectar con Ollama en {baseUrl}.");
		}
		catch (JsonException)
		{
			return new("inactivo", null, baseUrl, "La respuesta de Ollama no es válida.");
		}
		catch (OperationCanceledException) when (!ct.IsCancellationRequested)
		{
			// Se canceló por nuestro límite de 3 s, no porque el navegador se fue.
			return new("inactivo", null, baseUrl, "Ollama no respondió a tiempo.");
		}
	}

	public Task<List<Modelo>> ObtenerModelosAsync(CancellationToken ct) =>
		ObtenerListaModelosAsync("/api/tags", ct);

	public Task<List<Modelo>> ObtenerModelosEnMemoriaAsync(CancellationToken ct) =>
		ObtenerListaModelosAsync("/api/ps", ct);

	/// <summary>
	/// Une <c>/api/tags</c> (instalados) con <c>/api/ps</c> (en memoria). Activos primero, luego por nombre.
	/// Un modelo que aparece en <c>/api/ps</c> pero no en <c>/api/tags</c> también se incluye.
	/// </summary>
	public async Task<List<EstadoModelo>> ObtenerEstadoModelosAsync(CancellationToken ct)
	{
		var instaladosTarea = ObtenerModelosAsync(ct);
		var activosTarea = ObtenerModelosEnMemoriaAsync(ct);
		await Task.WhenAll(instaladosTarea, activosTarea);

		var activos = activosTarea.Result
			.GroupBy(m => m.Name, StringComparer.OrdinalIgnoreCase)
			.ToDictionary(g => g.Key, g => g.First(), StringComparer.OrdinalIgnoreCase);

		var resultado = new List<EstadoModelo>();
		foreach (var m in instaladosTarea.Result)
		{
			activos.TryGetValue(m.Name, out var enMemoria);
			resultado.Add(CrearEstadoModelo(m, enMemoria));
			if (enMemoria is not null)
				activos.Remove(m.Name);
		}

		// Cargados en memoria que /api/tags no lista.
		resultado.AddRange(activos.Values.Select(m => CrearEstadoModelo(m, m)));

		return [.. resultado
			.OrderByDescending(m => m.Activo)
			.ThenBy(m => m.Nombre, StringComparer.OrdinalIgnoreCase)];
	}

	private static EstadoModelo CrearEstadoModelo(Modelo baseInfo, Modelo? enMemoria) => new(
		baseInfo.Name,
		enMemoria is not null,
		enMemoria?.Size ?? baseInfo.Size,
		enMemoria?.SizeVram,
		enMemoria?.ContextLength,
		enMemoria?.ExpiresAt,
		baseInfo.Details?.Family,
		baseInfo.Details?.ParameterSize,
		baseInfo.Details?.QuantizationLevel);

	private async Task<List<Modelo>> ObtenerListaModelosAsync(string ruta, CancellationToken ct)
	{
		using var limite = CancellationTokenSource.CreateLinkedTokenSource(ct);
		limite.CancelAfter(TimeSpan.FromSeconds(3));
		try
		{
			using var respuesta = await http.GetAsync(ConstruirUri(ruta), limite.Token);
			if (!respuesta.IsSuccessStatusCode)
				throw new OllamaExcepcion($"Ollama respondió con el código {(int)respuesta.StatusCode}.", StatusCodes.Status502BadGateway);

			// /api/tags y /api/ps devuelven { "models": [ ... ] }, no un array en la raíz.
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
	/// Consulta <c>POST /api/show</c> en Ollama y extrae los detalles técnicos del modelo.
	/// </summary>
	public async Task<DetalleModelo> ObtenerDetalleModeloAsync(string nombre, CancellationToken ct)
	{
		using var limite = CancellationTokenSource.CreateLinkedTokenSource(ct);
		limite.CancelAfter(TimeSpan.FromSeconds(5));
		try
		{
			using var solicitud = new HttpRequestMessage(HttpMethod.Post, ConstruirUri("/api/show"))
			{
				Content = JsonContent.Create(new { model = nombre })
			};
			using var respuesta = await http.SendAsync(solicitud, limite.Token);

			if (respuesta.StatusCode == HttpStatusCode.NotFound)
			{
				var detalle = await LeerErrorOllamaAsync(respuesta, limite.Token);
				throw new OllamaExcepcion(detalle ?? $"No se encontró el modelo '{nombre}'.", StatusCodes.Status404NotFound);
			}

			if (!respuesta.IsSuccessStatusCode)
			{
				var detalle = await LeerErrorOllamaAsync(respuesta, limite.Token);
				throw new OllamaExcepcion(detalle ?? $"Ollama respondió con el código {(int)respuesta.StatusCode}.", StatusCodes.Status502BadGateway);
			}

			await using var stream = await respuesta.Content.ReadAsStreamAsync(limite.Token);
			using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: limite.Token);
			var root = doc.RootElement;
			if (root.ValueKind != JsonValueKind.Object)
				throw new OllamaExcepcion("La respuesta de Ollama no es válida.", StatusCodes.Status502BadGateway);

			string? familia = null;
			List<string>? familias = null;
			string? tamanoParametros = null;
			string? cuantizacion = null;
			string? formato = null;
			long? contextLengthDetails = null;

			if (root.TryGetProperty("details", out var details) && details.ValueKind == JsonValueKind.Object)
			{
				familia = LeerString(details, "family");
				familias = LeerListaStrings(details, "families");
				tamanoParametros = LeerString(details, "parameter_size");
				cuantizacion = LeerString(details, "quantization_level");
				formato = LeerString(details, "format");
				contextLengthDetails = LeerLong(details, "context_length");
			}

			long? contextLength = null;
			if (root.TryGetProperty("model_info", out var modelInfo) && modelInfo.ValueKind == JsonValueKind.Object)
			{
				foreach (var prop in modelInfo.EnumerateObject())
				{
					if ((prop.Name.Equals("context_length", StringComparison.OrdinalIgnoreCase)
						|| prop.Name.EndsWith(".context_length", StringComparison.OrdinalIgnoreCase))
						&& prop.Value.ValueKind == JsonValueKind.Number
						&& prop.Value.TryGetInt64(out var valor))
					{
						contextLength = valor;
						break;
					}
				}
			}

			contextLength ??= contextLengthDetails;
			var capabilities = LeerListaStrings(root, "capabilities");
			var parametros = LeerString(root, "parameters");

			return new DetalleModelo(
				nombre,
				familia,
				familias,
				tamanoParametros,
				cuantizacion,
				formato,
				contextLength,
				capabilities,
				parametros);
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
	/// Descarga un modelo de la memoria enviando <c>keep_alive: 0</c> a <c>POST /api/generate</c>.
	/// </summary>
	public async Task DetenerModeloAsync(string model, CancellationToken ct)
	{
		using var limite = CancellationTokenSource.CreateLinkedTokenSource(ct);
		limite.CancelAfter(TimeSpan.FromSeconds(10));
		try
		{
			using var solicitud = new HttpRequestMessage(HttpMethod.Post, ConstruirUri("/api/generate"))
			{
				Content = JsonContent.Create(new PeticionDetenerOllama(model, 0))
			};
			using var respuesta = await http.SendAsync(solicitud, limite.Token);

			if (!respuesta.IsSuccessStatusCode)
			{
				var detalle = await LeerErrorOllamaAsync(respuesta, limite.Token);
				throw new OllamaExcepcion(detalle ?? $"Ollama respondió con el código {(int)respuesta.StatusCode}.", StatusCodes.Status502BadGateway);
			}
		}
		catch (HttpRequestException)
		{
			throw new OllamaExcepcion("No se pudo conectar con Ollama.", StatusCodes.Status502BadGateway);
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

		var keepAlive = string.IsNullOrWhiteSpace(peticion.KeepAlive) ? null : peticion.KeepAlive.Trim();
		var cuerpo = new PeticionChatOllama(peticion.Model!, mensajes, Stream: true, peticion.Options, keepAlive);
		var solicitud = new HttpRequestMessage(HttpMethod.Post, ConstruirUri("/api/chat"))
		{
			Content = JsonContent.Create(cuerpo)
		};

		return http.SendAsync(solicitud, HttpCompletionOption.ResponseHeadersRead, ct);
	}

	internal static async Task<string?> LeerErrorOllamaAsync(HttpResponseMessage respuesta, CancellationToken ct)
	{
		try
		{
			var cuerpo = await respuesta.Content.ReadAsStringAsync(ct);
			if (string.IsNullOrWhiteSpace(cuerpo))
				return null;

			using var doc = JsonDocument.Parse(cuerpo);
			if (doc.RootElement.ValueKind == JsonValueKind.Object
				&& doc.RootElement.TryGetProperty("error", out var prop)
				&& prop.ValueKind == JsonValueKind.String)
			{
				var mensaje = prop.GetString();
				return string.IsNullOrWhiteSpace(mensaje) ? null : mensaje;
			}

			return null;
		}
		catch (OperationCanceledException) when (ct.IsCancellationRequested)
		{
			return null;
		}
		catch (Exception ex) when (ex is JsonException or HttpRequestException or IOException)
		{
			return null;
		}
	}

	private static string? LeerString(JsonElement obj, string propiedad) =>
		obj.TryGetProperty(propiedad, out var prop) && prop.ValueKind == JsonValueKind.String
			? prop.GetString()
			: null;

	private static long? LeerLong(JsonElement obj, string propiedad) =>
		obj.TryGetProperty(propiedad, out var prop)
		&& prop.ValueKind == JsonValueKind.Number
		&& prop.TryGetInt64(out var valor)
			? valor
			: null;

	private static List<string>? LeerListaStrings(JsonElement obj, string propiedad)
	{
		if (!obj.TryGetProperty(propiedad, out var prop) || prop.ValueKind != JsonValueKind.Array)
			return null;

		var lista = new List<string>();
		foreach (var item in prop.EnumerateArray())
		{
			if (item.ValueKind == JsonValueKind.String && item.GetString() is { } texto)
				lista.Add(texto);
		}

		return lista;
	}

	/// <summary>
	/// Cuerpo que consume <c>POST /api/chat</c> de Ollama. <c>options</c> y <c>keep_alive</c> se omiten si son nulos.
	/// </summary>
	private sealed record PeticionChatOllama(
		string Model,
		List<MensajeChat> Messages,
		bool Stream,
		[property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
		OpcionesChat? Options,
		[property: JsonPropertyName("keep_alive")]
		[property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
		string? KeepAlive);

	private sealed record PeticionDetenerOllama(
		string Model,
		[property: JsonPropertyName("keep_alive")]
		int KeepAlive);
}
