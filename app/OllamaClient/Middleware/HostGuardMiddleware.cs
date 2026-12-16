namespace OllamaClient.Middleware;

/// <summary>
/// Rechaza peticiones cuyo encabezado <c>Host</c> no coincida con el puerto local permitido,
/// mitigando ataques de DNS rebinding.
/// </summary>
public sealed class HostGuardMiddleware(RequestDelegate siguiente)
{
	public Task InvokeAsync(HttpContext contexto)
	{
		if (EsHostPermitido(contexto.Request.Host))
			return siguiente(contexto);

		contexto.Response.StatusCode = StatusCodes.Status403Forbidden;
		return contexto.Response.WriteAsJsonAsync(
			new { error = "Host no permitido." },
			contexto.RequestAborted);
	}

	private static bool EsHostPermitido(HostString host) =>
		host.HasValue
		&& (string.Equals(host.Value, "127.0.0.1:5750", StringComparison.OrdinalIgnoreCase)
			|| string.Equals(host.Value, "localhost:5750", StringComparison.OrdinalIgnoreCase));
}
