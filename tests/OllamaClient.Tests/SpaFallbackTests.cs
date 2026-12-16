using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;

namespace OllamaClient.Tests;

public class SpaFallbackTests
{
	[Fact]
	public async Task Fallback_ManejaRutasSpaYApiCorrectamente()
	{
		var webRoot = Path.Combine(Path.GetTempPath(), "OllamaClient.Tests_" + Guid.NewGuid().ToString("N"));
		Directory.CreateDirectory(webRoot);
		const string htmlEsperado = "<!doctype html><html><body>SPA</body></html>";
		await File.WriteAllTextAsync(Path.Combine(webRoot, "index.html"), htmlEsperado);

		var builder = WebApplication.CreateBuilder(new WebApplicationOptions
		{
			WebRootPath = webRoot
		});
		builder.WebHost.UseUrls("http://127.0.0.1:0");

		await using var app = builder.Build();
		app.UseDefaultFiles();
		app.UseStaticFiles();
		app.MapGet("/api/ping", () => Results.Ok(new { ok = true }));
		Program.MapFallbacks(app);

		try
		{
			await app.StartAsync();
			using var cliente = new HttpClient { BaseAddress = new Uri(app.Urls.First()) };

			var spa = await cliente.GetAsync("/configuracion");
			Assert.Equal(HttpStatusCode.OK, spa.StatusCode);
			var spaCuerpo = await spa.Content.ReadAsStringAsync();
			Assert.Contains(htmlEsperado, spaCuerpo);

			var apiGet = await cliente.GetAsync("/api/no-existe");
			Assert.Equal(HttpStatusCode.NotFound, apiGet.StatusCode);
			Assert.Equal("application/json", apiGet.Content.Headers.ContentType?.MediaType);
			using (var docGet = JsonDocument.Parse(await apiGet.Content.ReadAsStringAsync()))
			{
				Assert.False(string.IsNullOrWhiteSpace(docGet.RootElement.GetProperty("error").GetString()));
			}

			var apiPost = await cliente.PostAsync("/api/otra/ruta.json", content: null);
			Assert.Equal(HttpStatusCode.NotFound, apiPost.StatusCode);
			Assert.Equal("application/json", apiPost.Content.Headers.ContentType?.MediaType);
			using (var docPost = JsonDocument.Parse(await apiPost.Content.ReadAsStringAsync()))
			{
				Assert.False(string.IsNullOrWhiteSpace(docPost.RootElement.GetProperty("error").GetString()));
			}

			var ping = await cliente.GetAsync("/api/ping");
			Assert.Equal(HttpStatusCode.OK, ping.StatusCode);
		}
		finally
		{
			await app.StopAsync();
			if (Directory.Exists(webRoot))
				Directory.Delete(webRoot, recursive: true);
		}
	}
}
