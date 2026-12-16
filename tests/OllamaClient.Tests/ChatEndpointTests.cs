using System.Net;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.DependencyInjection;
using OllamaClient.Endpoints;
using OllamaClient.Services;

namespace OllamaClient.Tests;

public class ChatEndpointTests
{
	[Fact]
	public async Task PostChat_JsonMalformado_Devuelve400Json()
	{
		await using var servidor = await IniciarServidorAsync(_ => new HttpResponseMessage(HttpStatusCode.OK));

		using var contenido = new StringContent("{roto", Encoding.UTF8, "application/json");
		var resp = await servidor.Cliente.PostAsync("/api/chat", contenido);

		Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
		Assert.Equal("application/json", resp.Content.Headers.ContentType?.MediaType);
		Assert.Equal("El cuerpo de la petición no es válido.", await LeerErrorAsync(resp));
	}

	[Fact]
	public async Task PostChat_CuerpoNull_Devuelve400Json()
	{
		await using var servidor = await IniciarServidorAsync(_ => new HttpResponseMessage(HttpStatusCode.OK));

		using var contenido = new StringContent("null", Encoding.UTF8, "application/json");
		var resp = await servidor.Cliente.PostAsync("/api/chat", contenido);

		Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
		Assert.Equal("application/json", resp.Content.Headers.ContentType?.MediaType);
		Assert.Equal("El cuerpo de la petición no es válido.", await LeerErrorAsync(resp));
	}

	[Fact]
	public async Task PostChat_ErrorOllamaConJson_PropagaDetalleEn502()
	{
		await using var servidor = await IniciarServidorAsync(_ =>
			new HttpResponseMessage(HttpStatusCode.NotFound)
			{
				Content = new StringContent("""{"error":"model 'x' not found"}""", Encoding.UTF8, "application/json")
			});

		using var contenido = CrearPeticionValida();
		var resp = await servidor.Cliente.PostAsync("/api/chat", contenido);

		Assert.Equal(HttpStatusCode.BadGateway, resp.StatusCode);
		Assert.Equal("model 'x' not found", await LeerErrorAsync(resp));
	}

	[Fact]
	public async Task PostChat_ErrorOllamaTextoPlano_UsaFallback502()
	{
		await using var servidor = await IniciarServidorAsync(_ =>
			new HttpResponseMessage(HttpStatusCode.InternalServerError)
			{
				Content = new StringContent("fallo interno", Encoding.UTF8, "text/plain")
			});

		using var contenido = CrearPeticionValida();
		var resp = await servidor.Cliente.PostAsync("/api/chat", contenido);

		Assert.Equal(HttpStatusCode.BadGateway, resp.StatusCode);
		Assert.Equal("Ollama rechazó el chat (500).", await LeerErrorAsync(resp));
	}

	[Fact]
	public async Task PostChat_StreamExitoso_CopiaNdjson()
	{
		const string ndjson = "{\"message\":{\"content\":\"hola\"},\"done\":false}\n{\"done\":true}\n";
		await using var servidor = await IniciarServidorAsync(_ =>
			new HttpResponseMessage(HttpStatusCode.OK)
			{
				Content = new StringContent(ndjson, Encoding.UTF8, "application/x-ndjson")
			});

		using var contenido = CrearPeticionValida();
		var resp = await servidor.Cliente.PostAsync("/api/chat", contenido);

		Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
		Assert.Equal("application/x-ndjson", resp.Content.Headers.ContentType?.MediaType);
		Assert.Equal(ndjson, await resp.Content.ReadAsStringAsync());
	}

	[Fact]
	public async Task GetDetalleModelo_SinNombre_Devuelve400Json()
	{
		await using var servidor = await IniciarServidorAsync(_ => new HttpResponseMessage(HttpStatusCode.OK));

		var resp = await servidor.Cliente.GetAsync("/api/modelos/detalle");

		Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
		Assert.False(string.IsNullOrWhiteSpace(await LeerErrorAsync(resp)));
	}

	[Fact]
	public async Task PostDetenerModelo_ValidaYResponde200()
	{
		await using var servidor = await IniciarServidorAsync(_ =>
			new HttpResponseMessage(HttpStatusCode.OK)
			{
				Content = new StringContent("""{"done":true}""", Encoding.UTF8, "application/json")
			});

		using var vacio = new StringContent("""{"model":""}""", Encoding.UTF8, "application/json");
		var respVacio = await servidor.Cliente.PostAsync("/api/modelos/detener", vacio);
		Assert.Equal(HttpStatusCode.BadRequest, respVacio.StatusCode);

		using var valido = new StringContent("""{"model":"qwen2.5:7b"}""", Encoding.UTF8, "application/json");
		var respOk = await servidor.Cliente.PostAsync("/api/modelos/detener", valido);
		Assert.Equal(HttpStatusCode.OK, respOk.StatusCode);
		using var doc = JsonDocument.Parse(await respOk.Content.ReadAsStringAsync());
		Assert.True(doc.RootElement.GetProperty("detenido").GetBoolean());
		Assert.Equal("qwen2.5:7b", doc.RootElement.GetProperty("model").GetString());
	}

	private static StringContent CrearPeticionValida() =>
		new("""{"model":"qwen2.5:7b","messages":[{"role":"user","content":"hola"}]}""", Encoding.UTF8, "application/json");

	private static async Task<string?> LeerErrorAsync(HttpResponseMessage resp)
	{
		using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
		return doc.RootElement.GetProperty("error").GetString();
	}

	private static async Task<ServidorPrueba> IniciarServidorAsync(Func<HttpRequestMessage, HttpResponseMessage> handler)
	{
		var tempDir = Path.Combine(Path.GetTempPath(), "OllamaClient.Tests_" + Guid.NewGuid().ToString("N"));
		Directory.CreateDirectory(tempDir);

		var builder = WebApplication.CreateBuilder();
		builder.WebHost.UseUrls("http://127.0.0.1:0");
		var config = new ConfiguracionLocal(Path.Combine(tempDir, "config.json"), "http://127.0.0.1:11434");
		builder.Services.AddSingleton(config);
		builder.Services.AddSingleton(_ =>
		{
			var http = new HttpClient(new HandlerFalso(handler));
			return new OllamaApi(http, config);
		});

		var app = builder.Build();
		app.MapOllamaEndpoints();
		await app.StartAsync();

		var cliente = new HttpClient { BaseAddress = new Uri(app.Urls.First()) };
		return new ServidorPrueba(app, cliente, tempDir);
	}

	private sealed class HandlerFalso(Func<HttpRequestMessage, HttpResponseMessage> responder) : HttpMessageHandler
	{
		protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
			Task.FromResult(responder(request));
	}

	private sealed class ServidorPrueba(WebApplication app, HttpClient cliente, string tempDir) : IAsyncDisposable
	{
		public HttpClient Cliente { get; } = cliente;

		public async ValueTask DisposeAsync()
		{
			Cliente.Dispose();
			await app.StopAsync();
			await app.DisposeAsync();
			if (Directory.Exists(tempDir))
				Directory.Delete(tempDir, recursive: true);
		}
	}
}
