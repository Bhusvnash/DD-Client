using Microsoft.Extensions.Options;
using OllamaClient.Endpoints;
using OllamaClient.Middleware;
using OllamaClient.Services;

var builder = WebApplication.CreateBuilder(CrearOpcionesHost(args, AppContext.BaseDirectory));

builder.WebHost.UseUrls("http://127.0.0.1:5750");

// Configuración: appsettings.json y, por encima, la variable de entorno Ollama__BaseUrl
builder.Services
		.AddOptions<OllamaOptions>()
		.Bind(builder.Configuration.GetSection(OllamaOptions.Seccion))
		.Validate(o => Uri.TryCreate(o.BaseUrl, UriKind.Absolute, out _),
							"Ollama:BaseUrl no es una URL válida (ej. http://127.0.0.1:11434).")
		.ValidateOnStart();

builder.Services
		.AddOptions<ExportacionOptions>()
		.Bind(builder.Configuration.GetSection(ExportacionOptions.Seccion))
		.Validate(o => o.LimiteBytes > 0, "Exportacion:LimiteBytes debe ser mayor que 0.")
		.ValidateOnStart();

builder.Services.AddSingleton<Exportacion>();

builder.Services.AddHttpClient<OllamaApi>((sp, http) =>
{
		var opciones = sp.GetRequiredService<IOptions<OllamaOptions>>().Value;
		http.BaseAddress = new Uri(opciones.BaseUrl);
		http.Timeout = Timeout.InfiniteTimeSpan;
});

var app = builder.Build();

app.UseMiddleware<HostGuardMiddleware>();
app.UseDefaultFiles();
app.UseStaticFiles();
app.UseLimiteExportacion();

app.MapOllamaEndpoints();
app.MapExportacionEndpoints();
MapFallbacks(app);

app.Run();

public partial class Program
{
	internal static WebApplicationOptions CrearOpcionesHost(string[] args, string baseDirectory) =>
		Directory.Exists(Path.Combine(baseDirectory, "wwwroot"))
			? new WebApplicationOptions { Args = args, ContentRootPath = baseDirectory }
			: new WebApplicationOptions { Args = args };

	internal static void MapFallbacks(WebApplication app)
	{
		app.MapFallback("/api/{**ruta}", () =>
			Results.Json(new { error = "Ruta no encontrada." }, statusCode: StatusCodes.Status404NotFound));
		app.MapFallbackToFile("index.html");
	}
}