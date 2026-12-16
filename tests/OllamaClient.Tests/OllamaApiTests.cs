using System.Net;
using System.Text;
using Microsoft.AspNetCore.Http;
using OllamaClient.Services;

namespace OllamaClient.Tests;

public class OllamaApiTests
{
	[Fact]
	public async Task ObtenerModelosAsync_ConsultaTagsYDevuelveModelos()
	{
		string? rutaSolicitada = null;
		var api = CrearOllamaApi(req =>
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

	[Fact]
	public async Task ObtenerModelosEnMemoriaAsync_ConsultaPsYDevuelveModelos()
	{
		string? rutaSolicitada = null;
		var api = CrearOllamaApi(req =>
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

	[Fact]
	public async Task ObtenerModelosAsync_ErrorHttpOllama_LanzaOllamaExcepcion502()
	{
		var api = CrearOllamaApi(_ => new HttpResponseMessage(HttpStatusCode.InternalServerError));

		var ex = await Assert.ThrowsAsync<OllamaExcepcion>(() => api.ObtenerModelosAsync(CancellationToken.None));
		Assert.Equal(StatusCodes.Status502BadGateway, ex.CodigoHttp);
	}

	[Fact]
	public async Task ObtenerModelosEnMemoriaAsync_JsonInvalido_LanzaOllamaExcepcion502()
	{
		var api = CrearOllamaApi(_ => RespuestaJson(HttpStatusCode.OK, "{no-es-json"));

		var ex = await Assert.ThrowsAsync<OllamaExcepcion>(() => api.ObtenerModelosEnMemoriaAsync(CancellationToken.None));
		Assert.Equal(StatusCodes.Status502BadGateway, ex.CodigoHttp);
	}

	[Fact]
	public async Task ObtenerModelosAsync_ErrorRed_LanzaOllamaExcepcion502()
	{
		var api = CrearOllamaApi(_ => throw new HttpRequestException("fallo de red"));

		var ex = await Assert.ThrowsAsync<OllamaExcepcion>(() => api.ObtenerModelosAsync(CancellationToken.None));
		Assert.Equal(StatusCodes.Status502BadGateway, ex.CodigoHttp);
	}

	private static OllamaApi CrearOllamaApi(Func<HttpRequestMessage, HttpResponseMessage> handler)
	{
		var http = new HttpClient(new HandlerFalso(handler))
		{
			BaseAddress = new Uri("http://127.0.0.1:11434")
		};
		return new OllamaApi(http);
	}

	private static HttpResponseMessage RespuestaJson(HttpStatusCode status, string json) =>
		new(status) { Content = new StringContent(json, Encoding.UTF8, "application/json") };

	private sealed class HandlerFalso(Func<HttpRequestMessage, HttpResponseMessage> responder) : HttpMessageHandler
	{
		protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
			Task.FromResult(responder(request));
	}
}
