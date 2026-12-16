namespace OllamaClient.Endpoints;

/// <summary>
/// Respuestas JSON uniformes <c>{ "error": "..." }</c> para los endpoints de la API.
/// </summary>
internal static class RespuestasApi
{
	public static IResult Error(int codigo, string mensaje) =>
		Results.Json(new { error = mensaje }, statusCode: codigo);

	public static Task EscribirErrorAsync(HttpContext contexto, int codigo, string mensaje, CancellationToken ct)
	{
		contexto.Response.StatusCode = codigo;
		return contexto.Response.WriteAsJsonAsync(new { error = mensaje }, ct);
	}
}
