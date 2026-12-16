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

	private static StringContent CrearPeticionValida() =>
		new("""{"model":"qwen2.5:7b","messages":[{"role":"user","content":"hola"}]}""", Encoding.UTF8, "application/json");

	private static async Task<string?> LeerErrorAsync(HttpResponseMessage resp)
	{
		using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
		return doc.RootElement.GetProperty("error").GetString();
	}

	private static async Task<ServidorPrueba> IniciarServidorAsync(Func<HttpRequestMessage, HttpResponseMessage> handler)
	{
		var builder = WebApplication.CreateBuilder();
		builder.WebHost.UseUrls("http://127.0.0.1:0");
		builder.Services.AddSingleton(_ =>
		{
			var http = new HttpClient(new HandlerFalso(handler))
			{
				BaseAddress = new Uri("http://127.0.0.1:11434")
			};
			return new OllamaApi(http);
		});

		var app = builder.Build();
		app.MapOllamaEndpoints();
		await app.StartAsync();

		var cliente = new HttpClient { BaseAddress = new Uri(app.Urls.First()) };
		return new ServidorPrueba(app, cliente);
	}

	private sealed class HandlerFalso(Func<HttpRequestMessage, HttpResponseMessage> responder) : HttpMessageHandler
	{
		protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
			Task.FromResult(responder(request));
	}

	private sealed class ServidorPrueba(WebApplication app, HttpClient cliente) : IAsyncDisposable
	{
		public HttpClient Cliente { get; } = cliente;

		public async ValueTask DisposeAsync()
		{
			Cliente.Dispose();
			await app.StopAsync();
			await app.DisposeAsync();
		}
	}
}
