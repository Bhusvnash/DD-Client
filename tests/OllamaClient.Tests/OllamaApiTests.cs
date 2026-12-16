using System.Net;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Http;
using OllamaClient.Models;
using OllamaClient.Services;

namespace OllamaClient.Tests;

public class OllamaApiTests
{
	[Fact]
	public async Task ObtenerEstadoAsync_DevuelveBaseUrlDinamica()
	{
		var tempDir = CrearTempDir();
		try
		{
			var rutaConfig = Path.Combine(tempDir, "config.json");
			using var config = new ConfiguracionLocal(rutaConfig, "http://127.0.0.1:11434");

			Uri? uriSolicitada = null;
			var api = CrearOllamaApi(config, req =>
			{
				uriSolicitada = req.RequestUri;
				return RespuestaJson(HttpStatusCode.OK, """{"version":"0.6.1"}""");
			});

			var estado1 = await api.ObtenerEstadoAsync(CancellationToken.None);
			Assert.Equal("activo", estado1.Ollama);
			Assert.Equal("0.6.1", estado1.Version);
			Assert.Equal("http://127.0.0.1:11434", estado1.BaseUrl);
			Assert.Equal("http://127.0.0.1:11434/api/version", uriSolicitada?.ToString());

			await config.GuardarUrlBaseAsync("http://127.0.0.1:11435/", CancellationToken.None);
			var estado2 = await api.ObtenerEstadoAsync(CancellationToken.None);
			Assert.Equal("http://127.0.0.1:11435", estado2.BaseUrl);
			Assert.Equal("http://127.0.0.1:11435/api/version", uriSolicitada?.ToString());
		}
		finally
		{
			LimpiarTempDir(tempDir);
		}
	}

	[Fact]
	public async Task ObtenerModelosAsync_ConsultaTagsYDevuelveModelos()
	{
		var tempDir = CrearTempDir();
		try
		{
			using var config = new ConfiguracionLocal(Path.Combine(tempDir, "config.json"), "http://127.0.0.1:11434");
			string? rutaSolicitada = null;
			var api = CrearOllamaApi(config, req =>
			{
				rutaSolicitada = req.RequestUri?.PathAndQuery;
				const string json = """
					{
					  "models": [
					    { "name": "qwen2.5:7b", "model": "qwen2.5:7b", "size": 123, "digest": "abc" }
					  ]
					}
					""";
				return RespuestaJson(HttpStatusCode.OK, json);
			});

			var modelos = await api.ObtenerModelosAsync(CancellationToken.None);

			Assert.Equal("/api/tags", rutaSolicitada);
			Assert.Single(modelos);
			Assert.Equal("qwen2.5:7b", modelos[0].Name);
		}
		finally
		{
			LimpiarTempDir(tempDir);
		}
	}

	[Fact]
	public async Task ObtenerModelosEnMemoriaAsync_ConsultaPsYDevuelveModelos()
	{
		var tempDir = CrearTempDir();
		try
		{
			using var config = new ConfiguracionLocal(Path.Combine(tempDir, "config.json"), "http://127.0.0.1:11434");
			string? rutaSolicitada = null;
			var api = CrearOllamaApi(config, req =>
			{
				rutaSolicitada = req.RequestUri?.PathAndQuery;
				const string json = """
					{
					  "models": [
					    { "name": "llama3.2:3b", "model": "llama3.2:3b", "size": 456, "digest": "def" }
					  ]
					}
					""";
				return RespuestaJson(HttpStatusCode.OK, json);
			});

			var modelos = await api.ObtenerModelosEnMemoriaAsync(CancellationToken.None);

			Assert.Equal("/api/ps", rutaSolicitada);
			Assert.Single(modelos);
			Assert.Equal("llama3.2:3b", modelos[0].Name);
		}
		finally
		{
			LimpiarTempDir(tempDir);
		}
	}

	[Fact]
	public async Task ObtenerEstadoModelosAsync_UneTagsYPs_ActivosPrimero()
	{
		var tempDir = CrearTempDir();
		try
		{
			using var config = new ConfiguracionLocal(Path.Combine(tempDir, "config.json"), "http://127.0.0.1:11434");
			var api = CrearOllamaApi(config, req =>
			{
				var json = req.RequestUri?.AbsolutePath == "/api/ps"
					? """{ "models": [ { "name": "zeta:1b", "model": "zeta:1b", "size": 900, "digest": "z", "size_vram": 800, "context_length": 4096, "expires_at": "2030-01-01T00:00:00Z" } ] }"""
					: """{ "models": [ { "name": "alfa:3b", "model": "alfa:3b", "size": 100, "digest": "a" }, { "name": "zeta:1b", "model": "zeta:1b", "size": 900, "digest": "z", "details": { "family": "llama", "parameter_size": "1B", "quantization_level": "Q4_K_M" } } ] }""";
				return RespuestaJson(HttpStatusCode.OK, json);
			});

			var estado = await api.ObtenerEstadoModelosAsync(CancellationToken.None);

			Assert.Equal(2, estado.Count);
			Assert.Equal("zeta:1b", estado[0].Nombre);
			Assert.True(estado[0].Activo);
			Assert.Equal(800, estado[0].SizeVram);
			Assert.Equal(4096, estado[0].ContextLength);
			Assert.Equal("llama", estado[0].Familia);
			Assert.Equal("alfa:3b", estado[1].Nombre);
			Assert.False(estado[1].Activo);
			Assert.Null(estado[1].SizeVram);
		}
		finally
		{
			LimpiarTempDir(tempDir);
		}
	}

	[Fact]
	public async Task ObtenerModelosAsync_ErrorHttpOllama_LanzaOllamaExcepcion502()
	{
		var tempDir = CrearTempDir();
		try
		{
			using var config = new ConfiguracionLocal(Path.Combine(tempDir, "config.json"), "http://127.0.0.1:11434");
			var api = CrearOllamaApi(config, _ => new HttpResponseMessage(HttpStatusCode.InternalServerError));

			var ex = await Assert.ThrowsAsync<OllamaExcepcion>(() => api.ObtenerModelosAsync(CancellationToken.None));
			Assert.Equal(StatusCodes.Status502BadGateway, ex.CodigoHttp);
		}
		finally
		{
			LimpiarTempDir(tempDir);
		}
	}

	[Fact]
	public async Task ObtenerModelosEnMemoriaAsync_JsonInvalido_LanzaOllamaExcepcion502()
	{
		var tempDir = CrearTempDir();
		try
		{
			using var config = new ConfiguracionLocal(Path.Combine(tempDir, "config.json"), "http://127.0.0.1:11434");
			var api = CrearOllamaApi(config, _ => RespuestaJson(HttpStatusCode.OK, "{no-es-json"));

			var ex = await Assert.ThrowsAsync<OllamaExcepcion>(() => api.ObtenerModelosEnMemoriaAsync(CancellationToken.None));
			Assert.Equal(StatusCodes.Status502BadGateway, ex.CodigoHttp);
		}
		finally
		{
			LimpiarTempDir(tempDir);
		}
	}

	[Fact]
	public async Task ObtenerModelosAsync_ErrorRed_LanzaOllamaExcepcion502()
	{
		var tempDir = CrearTempDir();
		try
		{
			using var config = new ConfiguracionLocal(Path.Combine(tempDir, "config.json"), "http://127.0.0.1:11434");
			var api = CrearOllamaApi(config, _ => throw new HttpRequestException("fallo de red"));

			var ex = await Assert.ThrowsAsync<OllamaExcepcion>(() => api.ObtenerModelosAsync(CancellationToken.None));
			Assert.Equal(StatusCodes.Status502BadGateway, ex.CodigoHttp);
		}
		finally
		{
			LimpiarTempDir(tempDir);
		}
	}

	[Fact]
	public async Task ObtenerDetalleModeloAsync_MapeaShowYPropagaErrores()
	{
		var tempDir = CrearTempDir();
		try
		{
			using var config = new ConfiguracionLocal(Path.Combine(tempDir, "config.json"), "http://127.0.0.1:11434");
			string? cuerpoEnviado = null;
			var apiOk = CrearOllamaApi(config, req =>
			{
				cuerpoEnviado = req.Content!.ReadAsStringAsync().GetAwaiter().GetResult();
				const string json = """
					{
					  "parameters": "temperature 0.7",
					  "details": {
					    "format": "gguf",
					    "family": "qwen2",
					    "families": ["qwen2"],
					    "parameter_size": "7.6B",
					    "quantization_level": "Q4_K_M"
					  },
					  "model_info": {
					    "qwen2.context_length": 32768
					  },
					  "capabilities": ["completion", "tools"]
					}
					""";
				return RespuestaJson(HttpStatusCode.OK, json);
			});

			var detalle = await apiOk.ObtenerDetalleModeloAsync("qwen2.5:7b", CancellationToken.None);
			Assert.Contains("qwen2.5:7b", cuerpoEnviado);
			Assert.Equal("qwen2.5:7b", detalle.Nombre);
			Assert.Equal("qwen2", detalle.Familia);
			Assert.Equal(["qwen2"], detalle.Familias);
			Assert.Equal("7.6B", detalle.TamanoParametros);
			Assert.Equal("Q4_K_M", detalle.Cuantizacion);
			Assert.Equal("gguf", detalle.Formato);
			Assert.Equal(32768, detalle.ContextLength);
			Assert.Equal(["completion", "tools"], detalle.Capabilities);
			Assert.Equal("temperature 0.7", detalle.Parametros);

			var api404 = CrearOllamaApi(config, _ => RespuestaJson(HttpStatusCode.NotFound, """{"error":"modelo no existe"}"""));
			var ex404 = await Assert.ThrowsAsync<OllamaExcepcion>(() => api404.ObtenerDetalleModeloAsync("x", CancellationToken.None));
			Assert.Equal(StatusCodes.Status404NotFound, ex404.CodigoHttp);
			Assert.Equal("modelo no existe", ex404.Message);

			var api502 = CrearOllamaApi(config, _ => new HttpResponseMessage(HttpStatusCode.InternalServerError));
			var ex502 = await Assert.ThrowsAsync<OllamaExcepcion>(() => api502.ObtenerDetalleModeloAsync("x", CancellationToken.None));
			Assert.Equal(StatusCodes.Status502BadGateway, ex502.CodigoHttp);
		}
		finally
		{
			LimpiarTempDir(tempDir);
		}
	}

	[Fact]
	public async Task DetenerModeloAsync_EnviaKeepAliveCeroAGenerate()
	{
		var tempDir = CrearTempDir();
		try
		{
			using var config = new ConfiguracionLocal(Path.Combine(tempDir, "config.json"), "http://127.0.0.1:11434");
			string? ruta = null;
			string? cuerpo = null;

			var api = CrearOllamaApi(config, req =>
			{
				ruta = req.RequestUri?.PathAndQuery;
				cuerpo = req.Content!.ReadAsStringAsync().GetAwaiter().GetResult();
				return RespuestaJson(HttpStatusCode.OK, """{"done":true}""");
			});

			await api.DetenerModeloAsync("qwen2.5:7b", CancellationToken.None);

			Assert.Equal("/api/generate", ruta);
			using var doc = JsonDocument.Parse(cuerpo!);
			Assert.Equal("qwen2.5:7b", doc.RootElement.GetProperty("model").GetString());
			Assert.Equal(0, doc.RootElement.GetProperty("keep_alive").GetInt32());
		}
		finally
		{
			LimpiarTempDir(tempDir);
		}
	}

	[Fact]
	public async Task EnviarChatAsync_IncluyeKeepAliveYSystemCuandoCorresponde()
	{
		var tempDir = CrearTempDir();
		try
		{
			using var config = new ConfiguracionLocal(Path.Combine(tempDir, "config.json"), "http://127.0.0.1:11434");
			string? cuerpo = null;

			var api = CrearOllamaApi(config, req =>
			{
				cuerpo = req.Content!.ReadAsStringAsync().GetAwaiter().GetResult();
				return new HttpResponseMessage(HttpStatusCode.OK);
			});

			var peticion = new PeticionChat(
				"qwen2.5:7b",
				"Responde breve",
				[new MensajeChat("user", "hola")],
				new OpcionesChat(0.2, 4096),
				"10m");

			using var _ = await api.EnviarChatAsync(peticion, CancellationToken.None);

			using var doc = JsonDocument.Parse(cuerpo!);
			Assert.Equal("10m", doc.RootElement.GetProperty("keep_alive").GetString());
			var mensajes = doc.RootElement.GetProperty("messages");
			Assert.Equal(2, mensajes.GetArrayLength());
			Assert.Equal("system", mensajes[0].GetProperty("role").GetString());
			Assert.Equal("Responde breve", mensajes[0].GetProperty("content").GetString());
			Assert.Equal("user", mensajes[1].GetProperty("role").GetString());
		}
		finally
		{
			LimpiarTempDir(tempDir);
		}
	}

	private static OllamaApi CrearOllamaApi(ConfiguracionLocal config, Func<HttpRequestMessage, HttpResponseMessage> handler)
	{
		var http = new HttpClient(new HandlerFalso(handler));
		return new OllamaApi(http, config);
	}

	private static HttpResponseMessage RespuestaJson(HttpStatusCode status, string json) =>
		new(status) { Content = new StringContent(json, Encoding.UTF8, "application/json") };

	private static string CrearTempDir()
	{
		var dir = Path.Combine(Path.GetTempPath(), "OllamaClient.Tests_" + Guid.NewGuid().ToString("N"));
		Directory.CreateDirectory(dir);
		return dir;
	}

	private static void LimpiarTempDir(string dir)
	{
		if (Directory.Exists(dir))
			Directory.Delete(dir, recursive: true);
	}

	private sealed class HandlerFalso(Func<HttpRequestMessage, HttpResponseMessage> responder) : HttpMessageHandler
	{
		protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
			Task.FromResult(responder(request));
	}
}
