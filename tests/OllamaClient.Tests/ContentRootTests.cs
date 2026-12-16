using System.Net;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;

namespace OllamaClient.Tests;

public class ContentRootTests
{
	[Fact]
	public void CrearOpcionesHost_SinWwwroot_NoFijaContentRootPath()
	{
		var tempDir = Path.Combine(Path.GetTempPath(), "OllamaClient.Tests_" + Guid.NewGuid().ToString("N"));
		Directory.CreateDirectory(tempDir);
		try
		{
			var opciones = Program.CrearOpcionesHost([], tempDir);
			Assert.Null(opciones.ContentRootPath);
		}
		finally
		{
			if (Directory.Exists(tempDir))
				Directory.Delete(tempDir, recursive: true);
		}
	}

	[Fact]
	public async Task CrearOpcionesHost_ConWwwroot_SirveArchivosDesdeBaseDirectory()
	{
		var tempDir = Path.Combine(Path.GetTempPath(), "OllamaClient.Tests_" + Guid.NewGuid().ToString("N"));
		var webRoot = Path.Combine(tempDir, "wwwroot");
		Directory.CreateDirectory(webRoot);
		const string htmlEsperado = "<!doctype html><html><body>BASE-DIR-OK</body></html>";
		await File.WriteAllTextAsync(Path.Combine(webRoot, "index.html"), htmlEsperado);

		var opciones = Program.CrearOpcionesHost([], tempDir);
		Assert.Equal(tempDir, opciones.ContentRootPath);

		var builder = WebApplication.CreateBuilder(opciones);
		builder.WebHost.UseUrls("http://127.0.0.1:0");

		await using var app = builder.Build();
		app.UseDefaultFiles();
		app.UseStaticFiles();
		Program.MapFallbacks(app);

		try
		{
			await app.StartAsync();
			using var cliente = new HttpClient { BaseAddress = new Uri(app.Urls.First()) };

			var raiz = await cliente.GetAsync("/");
			Assert.Equal(HttpStatusCode.OK, raiz.StatusCode);
			Assert.Contains("BASE-DIR-OK", await raiz.Content.ReadAsStringAsync());

			var spa = await cliente.GetAsync("/configuracion");
			Assert.Equal(HttpStatusCode.OK, spa.StatusCode);
			Assert.Contains("BASE-DIR-OK", await spa.Content.ReadAsStringAsync());
		}
		finally
		{
			await app.StopAsync();
			if (Directory.Exists(tempDir))
				Directory.Delete(tempDir, recursive: true);
		}
	}
}
