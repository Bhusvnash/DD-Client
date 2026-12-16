using System.Diagnostics;
using System.Globalization;
using System.Text;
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
/// Arma el Markdown de la charla y lo guarda en Documentos/ollamaClient.
/// </summary>
public class Exportacion(IOptions<ExportacionOptions> opciones)
{
		private static readonly Encoding Utf8SinBom = new UTF8Encoding(encoderShouldEmitUTF8Identifier: false);

		public long LimiteBytes => opciones.Value.LimiteBytes;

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
		/// Crea la carpeta si falta, escribe un temporal y lo renombra. No pisa un archivo ya existente.
		/// </summary>
		public async Task<RespuestaExportar> GuardarAsync(string markdown, CancellationToken ct)
		{
				var carpeta = Path.Combine(ResolverCarpetaDocumentos(), "ollamaClient");
				Directory.CreateDirectory(carpeta);

				var ahora = DateTime.Now;
				var temporal = Path.Combine(carpeta, "." + Guid.NewGuid().ToString("N") + ".tmp");
				try
				{
						await File.WriteAllTextAsync(temporal, markdown, Utf8SinBom, ct);

						for (var intento = 0; intento < 1000; intento++)
						{
								var nombre = ElegirNombre(carpeta, ahora);
								var destino = Path.Combine(carpeta, nombre);
								try
								{
										File.Move(temporal, destino);
										var ruta = Path.GetFullPath(destino);
										return new RespuestaExportar(ruta, nombre, new FileInfo(ruta).Length);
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

						if (IntentarLeerCerca(linea, out var caracter, out var largo, out var resto))
						{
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

		private static string ElegirNombre(string carpeta, DateTime ahora)
		{
				var sello = ahora.ToString("yyyy-MM-dd_HH-mm-ss", CultureInfo.InvariantCulture);
				var nombre = sello + ".md";
				var n = 2;
				while (File.Exists(Path.Combine(carpeta, nombre)))
				{
						nombre = $"{sello}_{n}.md";
						n++;
				}

				return nombre;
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
}
