using System.Diagnostics;
using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using OllamaClient.Models;

namespace OllamaClient.Services;

/// <summary>
/// Límite del cuerpo de <c>POST /api/exportar</c>.
/// </summary>
public class ExportacionOptions
{
	public const string Seccion = "Exportacion";
	/// <summary>50 MiB. Un cuerpo más grande responde 413.</summary>
	public long LimiteBytes { get; set; } = 50L * 1024 * 1024;
}

/// <summary>
/// Arma, guarda, lista y parsea charlas Markdown en Documentos/ollamaClient.
/// </summary>
public partial class Exportacion
{
	private static readonly Encoding Utf8SinBom = new UTF8Encoding(encoderShouldEmitUTF8Identifier: false);
	private static readonly HashSet<string> NombresReservadosWindows = new(StringComparer.OrdinalIgnoreCase)
	{
		"CON", "PRN", "AUX", "NUL",
		"COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8", "COM9",
		"LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9"
	};

	private readonly IOptions<ExportacionOptions> _opciones;
	private readonly string? _carpetaCharlas;

	[ActivatorUtilitiesConstructor]
	public Exportacion(IOptions<ExportacionOptions> opciones)
		: this(opciones, null)
	{
	}

	internal Exportacion(IOptions<ExportacionOptions> opciones, string? carpetaCharlas)
	{
		_opciones = opciones;
		_carpetaCharlas = carpetaCharlas;
	}

	public long LimiteBytes => _opciones.Value.LimiteBytes;

	public static bool EsIdValido(string? id) =>
		!string.IsNullOrEmpty(id) && RegexId().IsMatch(id);

	/// <summary>
	/// Genera un slug seguro para nombre de archivo a partir del título.
	/// </summary>
	public static string SlugTitulo(string? titulo)
	{
		if (string.IsNullOrWhiteSpace(titulo))
			return "charla";

		var descompuesto = titulo.Trim().Normalize(NormalizationForm.FormD);
		var sb = new StringBuilder(descompuesto.Length);
		var ultimoFueGuion = false;

		foreach (var c in descompuesto)
		{
			if (CharUnicodeInfo.GetUnicodeCategory(c) == UnicodeCategory.NonSpacingMark)
				continue;

			var minuscula = char.ToLowerInvariant(c);
			if (minuscula is (>= 'a' and <= 'z') or (>= '0' and <= '9'))
			{
				sb.Append(minuscula);
				ultimoFueGuion = false;
			}
			else if (!ultimoFueGuion && sb.Length > 0)
			{
				sb.Append('-');
				ultimoFueGuion = true;
			}
		}

		var slug = sb.ToString().Trim('-');
		if (slug.Length > 60)
			slug = slug[..60].TrimEnd('-');

		if (string.IsNullOrEmpty(slug))
			return "charla";

		if (NombresReservadosWindows.Contains(slug))
			slug += "-charla";

		return slug;
	}

	/// <summary>
	/// Devuelve el <c>.md</c> o <c>null</c> si no queda ningún mensaje con texto.
	/// </summary>
	public string? ArmarMarkdown(IReadOnlyList<MensajeChat>? mensajes)
	{
		if (mensajes is null || mensajes.Count == 0)
			return null;

		var bloques = new List<string>();
		foreach (var mensaje in mensajes)
		{
			if (mensaje is null || mensaje.Role is not ("user" or "assistant"))
				continue;

			var texto = (mensaje.Content ?? "").Replace("\r\n", "\n").Replace('\r', '\n');
			if (string.IsNullOrWhiteSpace(texto))
				continue;

			texto = BalancearCercas(texto).TrimEnd('\n');
			var titulo = mensaje.Role == "user" ? "Usuario" : "Asistente";
			bloques.Add($"## {titulo}\n\n{texto}");
		}

		if (bloques.Count == 0)
			return null;

		return string.Join("\n\n", bloques) + "\n";
	}

	/// <summary>
	/// Guarda una charla nueva con ID por fecha o actualiza/renombra atómicamente una existente por su <c>id</c>.
	/// </summary>
	public async Task<RespuestaExportar> GuardarAsync(
		string markdown,
		string titulo,
		string? idExistente,
		CancellationToken ct)
	{
		var tituloLimpio = titulo.Trim();
		if (string.IsNullOrWhiteSpace(tituloLimpio))
			throw new ArgumentException("Indica un título para la charla.", nameof(titulo));

		var carpeta = ObtenerCarpetaCharlas();
		Directory.CreateDirectory(carpeta);

		var slug = SlugTitulo(tituloLimpio);
		var temporal = Path.Combine(carpeta, "." + Guid.NewGuid().ToString("N") + ".tmp");

		try
		{
			await File.WriteAllTextAsync(temporal, markdown, Utf8SinBom, ct);

			if (!string.IsNullOrWhiteSpace(idExistente))
			{
				var id = idExistente.Trim();
				if (!EsIdValido(id))
					throw new ArgumentException("El identificador de la charla no es válido.", nameof(idExistente));

				var anteriores = BuscarArchivosDeId(carpeta, id);
				var nombre = $"{id}_{slug}.md";
				var destino = Path.Combine(carpeta, nombre);
				File.Move(temporal, destino, overwrite: true);

				var rutaDestino = Path.GetFullPath(destino);
				var comparador = OperatingSystem.IsWindows() ? StringComparison.OrdinalIgnoreCase : StringComparison.Ordinal;
				foreach (var anterior in anteriores)
				{
					var rutaAnterior = Path.GetFullPath(anterior);
					if (!string.Equals(rutaAnterior, rutaDestino, comparador) && File.Exists(rutaAnterior))
						File.Delete(rutaAnterior);
				}

				return new RespuestaExportar(id, tituloLimpio, nombre, rutaDestino, new FileInfo(rutaDestino).Length);
			}

			var ahora = DateTime.Now;
			for (var intento = 0; intento < 1000; intento++)
			{
				var id = ElegirIdLibre(carpeta, ahora, intento);
				var nombre = $"{id}_{slug}.md";
				var destino = Path.Combine(carpeta, nombre);
				try
				{
					File.Move(temporal, destino);
					var ruta = Path.GetFullPath(destino);
					return new RespuestaExportar(id, tituloLimpio, nombre, ruta, new FileInfo(ruta).Length);
				}
				catch (IOException) when (File.Exists(destino))
				{
					// Otro guardado se quedó con ese nombre en el mismo segundo.
				}
			}

			throw new IOException("No quedó un nombre libre para el archivo.");
		}
		finally
		{
			if (File.Exists(temporal))
				File.Delete(temporal);
		}
	}

	/// <summary>
	/// Lista los <c>.md</c> en Documentos/ollamaClient (v1 y v2), ordenados del más reciente al más antiguo.
	/// </summary>
	public IReadOnlyList<ResumenCharla> ListarCharlas()
	{
		var carpeta = ObtenerCarpetaCharlas();
		if (!Directory.Exists(carpeta))
			return [];

		var resultado = new List<ResumenCharla>();
		foreach (var ruta in Directory.EnumerateFiles(carpeta, "*.md", SearchOption.TopDirectoryOnly))
		{
			var nombre = Path.GetFileName(ruta);
			var match = RegexArchivoCharla().Match(nombre);
			if (!match.Success)
				continue;

			var id = match.Groups["id"].Value;
			var slug = match.Groups["slug"];
			var titulo = slug.Success ? slug.Value : id;
			var info = new FileInfo(ruta);
			resultado.Add(new ResumenCharla(
				id,
				nombre,
				titulo,
				new DateTimeOffset(info.LastWriteTime),
				info.Length));
		}

		return resultado
			.OrderByDescending(c => c.FechaModificacion)
			.ThenByDescending(c => c.Id, StringComparer.Ordinal)
			.ToList();
	}

	/// <summary>
	/// Carga y parsea la charla correspondiente al <c>id</c>, o devuelve <c>null</c> si no existe.
	/// </summary>
	public async Task<CharlaCargada?> CargarCharlaAsync(string id, CancellationToken ct)
	{
		if (!EsIdValido(id))
			throw new ArgumentException("El identificador de la charla no es válido.", nameof(id));

		var carpeta = ObtenerCarpetaCharlas();
		if (!Directory.Exists(carpeta))
			return null;

		var archivos = BuscarArchivosDeId(carpeta, id);
		if (archivos.Count == 0)
			return null;

		var ruta = archivos[0];
		var nombre = Path.GetFileName(ruta);
		var match = RegexArchivoCharla().Match(nombre);
		var slug = match.Groups["slug"];
		var titulo = slug.Success ? slug.Value : id;

		var contenido = await File.ReadAllTextAsync(ruta, Utf8SinBom, ct);
		var mensajes = ParsearMarkdown(contenido);
		return new CharlaCargada(id, nombre, titulo, mensajes);
	}

	/// <summary>
	/// Parsea un archivo <c>.md</c> a turnos <c>user</c>/<c>assistant</c>, ignorando encabezados dentro de cercas abiertas.
	/// </summary>
	public static List<MensajeChat> ParsearMarkdown(string contenido)
	{
		var mensajes = new List<MensajeChat>();
		if (string.IsNullOrEmpty(contenido))
			return mensajes;

		var normalizado = contenido.Replace("\r\n", "\n").Replace('\r', '\n');
		var lineas = normalizado.Split('\n');

		var cercaActiva = '\0';
		var largoActivo = 0;
		string? rolActual = null;
		var buffer = new List<string>();

		foreach (var linea in lineas)
		{
			if (cercaActiva == '\0')
			{
				if (linea == "## Usuario")
				{
					VolcarTurno(mensajes, rolActual, buffer);
					rolActual = "user";
					buffer.Clear();
					continue;
				}

				if (linea == "## Asistente")
				{
					VolcarTurno(mensajes, rolActual, buffer);
					rolActual = "assistant";
					buffer.Clear();
					continue;
				}
			}

			ActualizarEstadoCerca(linea.AsSpan(), ref cercaActiva, ref largoActivo);
			if (rolActual is not null)
				buffer.Add(linea);
		}

		VolcarTurno(mensajes, rolActual, buffer);
		return mensajes;
	}

	/// <summary>
	/// Parser de estado para cercas Markdown (<c>```</c> o <c>~~~</c> de largo &gt;= 3 tras hasta 3 espacios).
	/// Respeta bloques anidados (p. ej. 4 backticks conteniendo 3) y cierra con el mismo carácter y longitud si queda abierto.
	/// </summary>
	internal static string BalancearCercas(string texto)
	{
		var cercaActiva = '\0';
		var largoActivo = 0;
		var inicio = 0;

		while (inicio <= texto.Length)
		{
			var fin = texto.IndexOf('\n', inicio);
			var linea = (fin < 0 ? texto.AsSpan(inicio) : texto.AsSpan(inicio, fin - inicio)).TrimEnd('\r');

			ActualizarEstadoCerca(linea, ref cercaActiva, ref largoActivo);

			if (fin < 0)
				break;
			inicio = fin + 1;
		}

		if (cercaActiva == '\0')
			return texto;

		if (texto.Length > 0 && texto[^1] != '\n')
			texto += "\n";
		return texto + new string(cercaActiva, largoActivo);
	}

	private static void VolcarTurno(List<MensajeChat> mensajes, string? rolActual, List<string> buffer)
	{
		if (rolActual is null || buffer.Count == 0)
			return;

		var inicio = 0;
		while (inicio < buffer.Count && string.IsNullOrWhiteSpace(buffer[inicio]))
			inicio++;

		var fin = buffer.Count - 1;
		while (fin >= inicio && string.IsNullOrWhiteSpace(buffer[fin]))
			fin--;

		if (inicio > fin)
			return;

		var contenido = string.Join('\n', buffer.GetRange(inicio, fin - inicio + 1));
		mensajes.Add(new MensajeChat(rolActual, contenido));
	}

	private static void ActualizarEstadoCerca(ReadOnlySpan<char> linea, ref char cercaActiva, ref int largoActivo)
	{
		if (!IntentarLeerCerca(linea, out var caracter, out var largo, out var resto))
			return;

		if (cercaActiva == '\0')
		{
			if (caracter == '~' || !resto.Contains('`'))
			{
				cercaActiva = caracter;
				largoActivo = largo;
			}
		}
		else if (caracter == cercaActiva && largo >= largoActivo && resto.IsWhiteSpace())
		{
			cercaActiva = '\0';
			largoActivo = 0;
		}
	}

	private static bool IntentarLeerCerca(
		ReadOnlySpan<char> linea,
		out char caracter,
		out int largo,
		out ReadOnlySpan<char> resto)
	{
		caracter = '\0';
		largo = 0;
		resto = ReadOnlySpan<char>.Empty;

		var i = 0;
		while (i < linea.Length && linea[i] == ' ' && i < 3)
			i++;

		if (i >= linea.Length)
			return false;

		var candidato = linea[i];
		if (candidato is not ('`' or '~'))
			return false;

		var marcas = 0;
		while (i < linea.Length && linea[i] == candidato)
		{
			marcas++;
			i++;
		}

		if (marcas < 3)
			return false;

		caracter = candidato;
		largo = marcas;
		resto = linea[i..];
		return true;
	}

	private string ObtenerCarpetaCharlas() =>
		_carpetaCharlas ?? Path.Combine(ResolverCarpetaDocumentos(), "ollamaClient");

	private static List<string> BuscarArchivosDeId(string carpeta, string id)
	{
		var encontrados = new List<string>();
		foreach (var ruta in Directory.EnumerateFiles(carpeta, id + "*.md", SearchOption.TopDirectoryOnly))
		{
			var match = RegexArchivoCharla().Match(Path.GetFileName(ruta));
			if (match.Success && string.Equals(match.Groups["id"].Value, id, StringComparison.Ordinal))
				encontrados.Add(ruta);
		}
		return encontrados;
	}

	private static string ElegirIdLibre(string carpeta, DateTime ahora, int desplazamientoInicial)
	{
		var sello = ahora.ToString("yyyy-MM-dd_HH-mm-ss", CultureInfo.InvariantCulture);
		var sufijo = desplazamientoInicial + 1;

		while (true)
		{
			var candidato = sufijo == 1 ? sello : $"{sello}-{sufijo}";
			if (BuscarArchivosDeId(carpeta, candidato).Count == 0)
				return candidato;
			sufijo++;
		}
	}

	/// <summary>
	/// Windows: Documentos del usuario, incluida la redirección de OneDrive.
	/// Linux: <c>XDG_DOCUMENTS_DIR</c> en user-dirs.dirs, si no <c>xdg-user-dir</c>, si no ~/Documents.
	/// </summary>
	private static string ResolverCarpetaDocumentos()
	{
		if (OperatingSystem.IsWindows())
		{
			var documentos = Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments);
			if (string.IsNullOrWhiteSpace(documentos))
				throw new IOException("No se encontró la carpeta Documentos.");
			return documentos;
		}

		var home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
		if (string.IsNullOrWhiteSpace(home))
			home = Environment.GetEnvironmentVariable("HOME") ?? "";

		if (TryLeerDocumentosXdg(home, out var desdeArchivo))
			return desdeArchivo;

		if (TryXdgUserDir(out var desdeComando))
			return desdeComando;

		if (string.IsNullOrWhiteSpace(home))
			throw new IOException("No se encontró la carpeta de documentos.");

		return Path.Combine(home, "Documents");
	}

	private static bool TryLeerDocumentosXdg(string home, out string ruta)
	{
		ruta = "";
		if (string.IsNullOrWhiteSpace(home))
			return false;

		var archivo = Path.Combine(home, ".config", "user-dirs.dirs");
		if (!File.Exists(archivo))
			return false;

		foreach (var linea in File.ReadLines(archivo))
		{
			var texto = linea.Trim();
			if (texto.Length == 0 || texto[0] == '#')
				continue;

			const string clave = "XDG_DOCUMENTS_DIR";
			if (!texto.StartsWith(clave, StringComparison.Ordinal))
				continue;

			var resto = texto[clave.Length..].TrimStart();
			if (resto.Length == 0 || resto[0] != '=')
				continue;

			var valor = ExpandirHome(Desquoted(resto[1..].Trim()), home);
			if (string.IsNullOrWhiteSpace(valor))
				return false;

			ruta = valor;
			return true;
		}

		return false;
	}

	private static string Desquoted(string valor)
	{
		if (valor.Length >= 2 && valor[0] == '"' && valor[^1] == '"')
			return valor[1..^1];
		return valor;
	}

	private static string ExpandirHome(string valor, string home)
	{
		valor = valor.Replace("${HOME}", home, StringComparison.Ordinal).Replace("$HOME", home, StringComparison.Ordinal);
		if (valor == "~")
			return home;
		if (valor.StartsWith("~/", StringComparison.Ordinal) || valor.StartsWith("~\\", StringComparison.Ordinal))
			return Path.Combine(home, valor[2..]);
		return valor;
	}

	private static bool TryXdgUserDir(out string ruta)
	{
		ruta = "";
		try
		{
			using var proceso = new Process
			{
				StartInfo = new ProcessStartInfo
				{
					FileName = "xdg-user-dir",
					ArgumentList = { "DOCUMENTS" },
					RedirectStandardOutput = true,
					RedirectStandardError = true,
					UseShellExecute = false,
					CreateNoWindow = true,
				}
			};

			if (!proceso.Start())
				return false;

			if (!proceso.WaitForExit(2000))
			{
				proceso.Kill(entireProcessTree: true);
				return false;
			}

			var salida = proceso.StandardOutput.ReadToEnd().Trim();
			if (proceso.ExitCode != 0 || string.IsNullOrWhiteSpace(salida))
				return false;

			ruta = salida;
			return true;
		}
		catch (Exception ex) when (ex is IOException or InvalidOperationException or System.ComponentModel.Win32Exception)
		{
			return false;
		}
	}

	[GeneratedRegex(@"^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}(?:-\d+)?$")]
	private static partial Regex RegexId();

	[GeneratedRegex(@"^(?<id>\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}(?:-\d+)?)(?:_(?<slug>.+))?\.md$")]
	private static partial Regex RegexArchivoCharla();
}
