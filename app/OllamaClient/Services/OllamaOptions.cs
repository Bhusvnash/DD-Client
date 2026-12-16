namespace OllamaClient.Services;
/// <summary>
/// Options for the Ollama API
/// </summary>
public class OllamaOptions
{
    public const string Seccion = "Ollama";

    public string BaseUrl { get; set; } = "http://127.0.0.1:11434";
}