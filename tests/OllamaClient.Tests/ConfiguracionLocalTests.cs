using System.Net;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.DependencyInjection;
using OllamaClient.Endpoints;
using OllamaClient.Services;

namespace OllamaClient.Tests;

public class ConfiguracionLocalTests
{
	[Fact]
	public void Constructor_SinArchivoConfig_UsaFallbackDeOpciones()
	{
		var tempDir = CrearTempDir();
		try
		{
			var ruta = Path.Combine(tempDir, "config.json");
			using var config = new ConfiguracionLocal(ruta, "http://127.0.0.1:11434/");

			Assert.Equal("http://127.0.0.1:11434", config.ObtenerUrlBase());
			Assert.False(File.Exists(ruta));
		}
		finally
		{
			LimpiarTempDir(tempDir);
		}
	}

	[Theory]
	[InlineData(null)]
	[InlineData("")]
	[InlineData("   ")]
	[InlineData("ftp://127.0.0.1:11434")]
	[InlineData("/api/relativa")]
	[InlineData("http://127.0.0.1:11434 con-espacio")]
	public async Task GuardarUrlBaseAsync_UrlInvalida_RechazaSinSobrescribir(string? urlInvalida)
	{
		var tempDir = CrearTempDir();
		try
		{
			var ruta = Path.Combine(tempDir, "config.json");
			using var config = new ConfiguracionLocal(ruta, "http://127.0.0.1:11434");

			await Assert.ThrowsAsync<ArgumentException>(() =>
				config.GuardarUrlBaseAsync(urlInvalida, CancellationToken.None));

			Assert.Equal("http://127.0.0.1:11434", config.ObtenerUrlBase());
			Assert.False(File.Exists(ruta));
		}
		finally
		{
			LimpiarTempDir(tempDir);
		}
	}

	[Fact]
	public async Task GuardarUrlBaseAsync_UrlValida_PersisteYRecargaDesdeDisco()
	{
		var tempDir = CrearTempDir();
		try
		{
			var ruta = Path.Combine(tempDir, "sub", "config.json");
			using (var config = new ConfiguracionLocal(ruta, "http://127.0.0.1:11434"))
			{
				var guardada = await config.GuardarUrlBaseAsync("https://mi-ollama.local:11435/", CancellationToken.None);
				Assert.Equal("https://mi-ollama.local:11435", guardada);
				Assert.Equal("https://mi-ollama.local:11435", config.ObtenerUrlBase());
			}

			using var recargada = new ConfiguracionLocal(ruta, "http://127.0.0.1:11434");
			Assert.Equal("https://mi-ollama.local:11435", recargada.ObtenerUrlBase());
		}
		finally
		{
			LimpiarTempDir(tempDir);
		}
	}

	[Fact]
	public async Task EndpointsConfiguracion_GetYPut_ValidanYPersisten()
	{
		var tempDir = CrearTempDir();
		var ruta = Path.Combine(tempDir, "config.json");

		var builder = WebApplication.CreateBuilder();
		builder.WebHost.UseUrls("http://127.0.0.1:0");
		builder.Services.AddSingleton(_ => new ConfiguracionLocal(ruta, "http://127.0.0.1:11434"));

		await using var app = builder.Build();
		app.MapConfiguracionEndpoints();
		await app.StartAsync();

		try
		{
			using var cliente = new HttpClient { BaseAddress = new Uri(app.Urls.First()) };

			var getInicial = await cliente.GetAsync("/api/configuracion");
			Assert.Equal(HttpStatusCode.OK, getInicial.StatusCode);
			using (var doc = JsonDocument.Parse(await getInicial.Content.ReadAsStringAsync()))
			{
				Assert.Equal("http://127.0.0.1:11434", doc.RootElement.GetProperty("ollamaBaseUrl").GetString());
			}

			using var invalido = new StringContent("""{"ollamaBaseUrl":"ftp://malo"}""", Encoding.UTF8, "application/json");
			var putInvalido = await cliente.PutAsync("/api/configuracion", invalido);
			Assert.Equal(HttpStatusCode.BadRequest, putInvalido.StatusCode);
			using (var doc = JsonDocument.Parse(await putInvalido.Content.ReadAsStringAsync()))
			{
				Assert.False(string.IsNullOrWhiteSpace(doc.RootElement.GetProperty("error").GetString()));
			}

			using var valido = new StringContent("""{"ollamaBaseUrl":"http://127.0.0.1:11435/"}""", Encoding.UTF8, "application/json");
			var putValido = await cliente.PutAsync("/api/configuracion", valido);
			Assert.Equal(HttpStatusCode.OK, putValido.StatusCode);
			using (var doc = JsonDocument.Parse(await putValido.Content.ReadAsStringAsync()))
			{
				Assert.Equal("http://127.0.0.1:11435", doc.RootElement.GetProperty("ollamaBaseUrl").GetString());
			}
		}
		finally
		{
			await app.StopAsync();
			LimpiarTempDir(tempDir);
		}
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
}
