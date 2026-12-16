using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Options;
using OllamaClient.Models;

namespace OllamaClient.Services;

/// <summary>
/// Persiste y resuelve la URL base de Ollama en <c>config.json</c>.
/// </summary>
public sealed class ConfiguracionLocal : IDisposable
{
	private static readonly Encoding Utf8SinBom = new UTF8Encoding(encoderShouldEmitUTF8Identifier: false);
	private readonly string _rutaArchivo;
	private readonly SemaphoreSlim _semaforo = new(1, 1);
	private string _urlBase;

	public ConfiguracionLocal(IOptions<OllamaOptions> opciones)
		: this(ResolverRutaConfig(), opciones.Value.BaseUrl)
	{
	}

	internal ConfiguracionLocal(string rutaArchivo, string urlPorDefecto)
	{
		_rutaArchivo = rutaArchivo;
		_urlBase = IntentarValidarUrl(urlPorDefecto, out var normalizada, out _)
			? normalizada
			: "http://127.0.0.1:11434";

		var cargada = LeerDesdeDisco();
		if (cargada is not null)
			_urlBase = cargada;
	}

	public string ObtenerUrlBase() => Volatile.Read(ref _urlBase);

	public static bool IntentarValidarUrl(string? valor, out string urlNormalizada, out string error)
	{
		urlNormalizada = string.Empty;
		if (string.IsNullOrWhiteSpace(valor))
		{
			error = "Indica la URL de Ollama.";
			return false;
		}

		for (var i = 0; i < valor.Length; i++)
		{
			if (char.IsWhiteSpace(valor[i]))
			{
				error = "La URL de Ollama no puede contener espacios.";
				return false;
			}
		}

		if (!Uri.TryCreate(valor, UriKind.Absolute, out var uri)
			|| (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps)
			|| string.IsNullOrWhiteSpace(uri.Host))
		{
			error = "La URL de Ollama debe ser una dirección http:// o https:// válida.";
			return false;
		}

		urlNormalizada = valor.TrimEnd('/');
		error = string.Empty;
		return true;
	}

	public async Task<string> GuardarUrlBaseAsync(string? url, CancellationToken ct)
	{
		if (!IntentarValidarUrl(url, out var normalizada, out var error))
			throw new ArgumentException(error, nameof(url));

		await _semaforo.WaitAsync(ct);
		var carpeta = Path.GetDirectoryName(_rutaArchivo)
			?? throw new IOException("No se pudo determinar la carpeta de configuración.");
		Directory.CreateDirectory(carpeta);

		var temporal = Path.Combine(carpeta, "." + Guid.NewGuid().ToString("N") + ".tmp");
		try
		{
			var json = JsonSerializer.Serialize(new ConfiguracionOllama(normalizada));
			await File.WriteAllTextAsync(temporal, json, Utf8SinBom, ct);
			File.Move(temporal, _rutaArchivo, overwrite: true);
			Volatile.Write(ref _urlBase, normalizada);
			return normalizada;
		}
		finally
		{
			if (File.Exists(temporal))
				File.Delete(temporal);
			_semaforo.Release();
		}
	}

	private string? LeerDesdeDisco()
	{
		try
		{
			if (!File.Exists(_rutaArchivo))
				return null;

			var json = File.ReadAllText(_rutaArchivo, Utf8SinBom);
			var datos = JsonSerializer.Deserialize<ConfiguracionOllama>(json);
			return IntentarValidarUrl(datos?.OllamaBaseUrl, out var normalizada, out _)
				? normalizada
				: null;
		}
		catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or JsonException)
		{
			return null;
		}
	}

	internal static string ResolverRutaConfig()
	{
		var baseDir = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
		if (string.IsNullOrWhiteSpace(baseDir))
		{
			var home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
			if (string.IsNullOrWhiteSpace(home))
				home = Environment.GetEnvironmentVariable("HOME") ?? ".";
			baseDir = Path.Combine(home, ".local", "share");
		}

		return Path.Combine(baseDir, "ollamaClient", "config.json");
	}

	public void Dispose() => _semaforo.Dispose();
}
