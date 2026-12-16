using OllamaClient.Endpoints;
using OllamaClient.Middleware;
using OllamaClient.Services;

var builder = WebApplication.CreateBuilder(CrearOpcionesHost(args, AppContext.BaseDirectory));

builder.WebHost.UseUrls("http://127.0.0.1:5750");

// Configuración: appsettings.json y, por encima, la variable de entorno Ollama__BaseUrl
builder.Services
	.AddOptions<OllamaOptions>()
	.Bind(builder.Configuration.GetSection(OllamaOptions.Seccion))
	.Validate(o => ConfiguracionLocal.IntentarValidarUrl(o.BaseUrl, out _, out _),
		"Ollama:BaseUrl no es una URL válida (ej. http://127.0.0.1:11434).")
	.ValidateOnStart();

builder.Services
	.AddOptions<ExportacionOptions>()
	.Bind(builder.Configuration.GetSection(ExportacionOptions.Seccion))
	.Validate(o => o.LimiteBytes > 0, "Exportacion:LimiteBytes debe ser mayor que 0.")
	.ValidateOnStart();

builder.Services.AddSingleton<ConfiguracionLocal>();
builder.Services.AddSingleton<Exportacion>();
builder.Services.AddSingleton<RecursosSistema>();

builder.Services.AddHttpClient<OllamaApi>(http =>
{
	http.Timeout = Timeout.InfiniteTimeSpan;
});

var app = builder.Build();

app.UseMiddleware<HostGuardMiddleware>();
app.UseDefaultFiles();
app.UseStaticFiles();
app.UseLimiteExportacion();

app.MapConfiguracionEndpoints();
app.MapOllamaEndpoints();
app.MapRecursosEndpoints();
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
			RespuestasApi.Error(StatusCodes.Status404NotFound, "Ruta no encontrada."));
		app.MapFallbackToFile("index.html");
	}
}
