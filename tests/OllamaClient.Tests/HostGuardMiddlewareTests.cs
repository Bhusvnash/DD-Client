using System.Text.Json;
using Microsoft.AspNetCore.Http;
using OllamaClient.Middleware;

namespace OllamaClient.Tests;

public class HostGuardMiddlewareTests
{
	[Theory]
	[InlineData("127.0.0.1:5750")]
	[InlineData("localhost:5750")]
	[InlineData("LOCALHOST:5750")]
	public async Task InvokeAsync_HostPermitido_ContinuaPipeline(string host)
	{
		var pasoSiguiente = false;
		var middleware = new HostGuardMiddleware(_ =>
		{
			pasoSiguiente = true;
			return Task.CompletedTask;
		});

		var contexto = new DefaultHttpContext();
		contexto.Request.Host = new HostString(host);

		await middleware.InvokeAsync(contexto);

		Assert.True(pasoSiguiente);
		Assert.Equal(StatusCodes.Status200OK, contexto.Response.StatusCode);
	}

	[Theory]
	[InlineData(null)]
	[InlineData("evil.com:5750")]
	[InlineData("127.0.0.1:8080")]
	[InlineData("localhost")]
	public async Task InvokeAsync_HostNoPermitido_Responde403Json(string? host)
	{
		var pasoSiguiente = false;
		var middleware = new HostGuardMiddleware(_ =>
		{
			pasoSiguiente = true;
			return Task.CompletedTask;
		});

		var contexto = new DefaultHttpContext();
		if (host is not null)
			contexto.Request.Host = new HostString(host);
		contexto.Response.Body = new MemoryStream();

		await middleware.InvokeAsync(contexto);

		Assert.False(pasoSiguiente);
		Assert.Equal(StatusCodes.Status403Forbidden, contexto.Response.StatusCode);
		Assert.StartsWith("application/json", contexto.Response.ContentType);

		contexto.Response.Body.Position = 0;
		using var doc = await JsonDocument.ParseAsync(contexto.Response.Body);
		Assert.False(string.IsNullOrWhiteSpace(doc.RootElement.GetProperty("error").GetString()));
	}
}
