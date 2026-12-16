using System.Net;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using OllamaClient.Endpoints;
using OllamaClient.Services;

namespace OllamaClient.Tests;

public class CharlasEndpointTests
{
	[Theory]
	[InlineData("..%2Fsecreto")]
	[InlineData("..%5Csecreto")]
	[InlineData("2026-12-16 14-05-30")]
	[InlineData("nombre-arbitrario")]
	public async Task GetCharla_IdInvalidoOTraversal_Devuelve400Json(string idInvalido)
	{
		var tempDir = CrearTempDir();
		await using var servidor = await IniciarServidorAsync(tempDir);
		try
		{
			var resp = await servidor.Cliente.GetAsync($"/api/charlas/{idInvalido}");

			Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
			Assert.Equal("application/json", resp.Content.Headers.ContentType?.MediaType);
			Assert.False(string.IsNullOrWhiteSpace(await LeerErrorAsync(resp)));
		}
		finally
		{
			await servidor.DisposeAsync();
			LimpiarTempDir(tempDir);
		}
	}

	[Fact]
	public async Task GetCharla_IdInexistente_Devuelve404Json()
	{
		var tempDir = CrearTempDir();
		await using var servidor = await IniciarServidorAsync(tempDir);
		try
		{
			var resp = await servidor.Cliente.GetAsync("/api/charlas/2026-12-16_14-05-30");

			Assert.Equal(HttpStatusCode.NotFound, resp.StatusCode);
			Assert.Equal("application/json", resp.Content.Headers.ContentType?.MediaType);
			Assert.False(string.IsNullOrWhiteSpace(await LeerErrorAsync(resp)));
		}
		finally
		{
			await servidor.DisposeAsync();
			LimpiarTempDir(tempDir);
		}
	}

	[Fact]
	public async Task PostExportar_SinTituloOConIdInvalido_Devuelve400Json()
	{
		var tempDir = CrearTempDir();
		await using var servidor = await IniciarServidorAsync(tempDir);
		try
		{
			using var sinTitulo = new StringContent(
				"""{"titulo":"   ","messages":[{"role":"user","content":"hola"}]}""",
				Encoding.UTF8,
				"application/json");
			var respTitulo = await servidor.Cliente.PostAsync("/api/exportar", sinTitulo);
			Assert.Equal(HttpStatusCode.BadRequest, respTitulo.StatusCode);
			Assert.False(string.IsNullOrWhiteSpace(await LeerErrorAsync(respTitulo)));

			using var idInvalido = new StringContent(
				"""{"id":"../mal","titulo":"Prueba","messages":[{"role":"user","content":"hola"}]}""",
				Encoding.UTF8,
				"application/json");
			var respId = await servidor.Cliente.PostAsync("/api/exportar", idInvalido);
			Assert.Equal(HttpStatusCode.BadRequest, respId.StatusCode);
			Assert.False(string.IsNullOrWhiteSpace(await LeerErrorAsync(respId)));
		}
		finally
		{
			await servidor.DisposeAsync();
			LimpiarTempDir(tempDir);
		}
	}

	[Fact]
	public async Task ExportarListarYCargar_FlujoCompleto_Funciona()
	{
		var tempDir = CrearTempDir();
		await using var servidor = await IniciarServidorAsync(tempDir);
		try
		{
			using var crear = new StringContent(
				"""{"titulo":"Guía LINQ","messages":[{"role":"user","content":"hola"},{"role":"assistant","content":"mundo"}]}""",
				Encoding.UTF8,
				"application/json");
			var respCrear = await servidor.Cliente.PostAsync("/api/exportar", crear);
			Assert.Equal(HttpStatusCode.OK, respCrear.StatusCode);

			string id;
			using (var doc = JsonDocument.Parse(await respCrear.Content.ReadAsStringAsync()))
			{
				id = doc.RootElement.GetProperty("id").GetString()!;
				Assert.Equal("Guía LINQ", doc.RootElement.GetProperty("titulo").GetString());
				Assert.Equal($"{id}_guia-linq.md", doc.RootElement.GetProperty("archivo").GetString());
			}

			var respLista = await servidor.Cliente.GetAsync("/api/charlas");
			Assert.Equal(HttpStatusCode.OK, respLista.StatusCode);
			using (var doc = JsonDocument.Parse(await respLista.Content.ReadAsStringAsync()))
			{
				Assert.Equal(1, doc.RootElement.GetArrayLength());
				Assert.Equal(id, doc.RootElement[0].GetProperty("id").GetString());
			}

			var respCargar = await servidor.Cliente.GetAsync($"/api/charlas/{id}");
			Assert.Equal(HttpStatusCode.OK, respCargar.StatusCode);
			using (var doc = JsonDocument.Parse(await respCargar.Content.ReadAsStringAsync()))
			{
				Assert.Equal(id, doc.RootElement.GetProperty("id").GetString());
				var mensajes = doc.RootElement.GetProperty("messages");
				Assert.Equal(2, mensajes.GetArrayLength());
				Assert.Equal("user", mensajes[0].GetProperty("role").GetString());
				Assert.Equal("hola", mensajes[0].GetProperty("content").GetString());
				Assert.Equal("assistant", mensajes[1].GetProperty("role").GetString());
				Assert.Equal("mundo", mensajes[1].GetProperty("content").GetString());
			}
		}
		finally
		{
			await servidor.DisposeAsync();
			LimpiarTempDir(tempDir);
		}
	}

	private static async Task<string?> LeerErrorAsync(HttpResponseMessage resp)
	{
		using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
		return doc.RootElement.GetProperty("error").GetString();
	}

	private static async Task<ServidorPrueba> IniciarServidorAsync(string carpetaCharlas)
	{
		var builder = WebApplication.CreateBuilder();
		builder.WebHost.UseUrls("http://127.0.0.1:0");
		builder.Services.AddSingleton(_ =>
			new Exportacion(Options.Create(new ExportacionOptions()), carpetaCharlas));

		var app = builder.Build();
		app.MapExportacionEndpoints();
		await app.StartAsync();

		var cliente = new HttpClient { BaseAddress = new Uri(app.Urls.First()) };
		return new ServidorPrueba(app, cliente);
	}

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
