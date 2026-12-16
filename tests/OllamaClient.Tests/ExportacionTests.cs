using Microsoft.Extensions.Options;
using OllamaClient.Models;
using OllamaClient.Services;

namespace OllamaClient.Tests;

public class ExportacionTests
{
	[Fact]
	public void BalancearCercas_BloqueBackticksSinCerrar_CierraConTresBackticks()
	{
		var entrada = "```csharp\nvar x = 1;";
		Assert.Equal("```csharp\nvar x = 1;\n```", Exportacion.BalancearCercas(entrada));
	}

	[Fact]
	public void BalancearCercas_BloqueTildesSinCerrar_CierraConTresTildes()
	{
		var entrada = "~~~bash\necho hola\n";
		Assert.Equal("~~~bash\necho hola\n~~~", Exportacion.BalancearCercas(entrada));
	}

	[Fact]
	public void BalancearCercas_BloqueAnidadoCerrado_NoAgregaCierreExtra()
	{
		var entrada = "````markdown\n```js\nconsole.log(1);\n```\n````";
		Assert.Equal(entrada, Exportacion.BalancearCercas(entrada));
	}

	[Fact]
	public void BalancearCercas_BloqueCuatroBackticksSinCerrar_CierraConCuatro()
	{
		var entrada = "````markdown\n```js\nconsole.log(1);\n```";
		Assert.Equal(entrada + "\n````", Exportacion.BalancearCercas(entrada));
	}

	[Fact]
	public void BalancearCercas_CierreConTextoDetras_NoCierraElBloque()
	{
		var entrada = "```text\n``` esto no cierra\nsigue dentro";
		Assert.Equal(entrada + "\n```", Exportacion.BalancearCercas(entrada));
	}

	[Fact]
	public void BalancearCercas_InlineYCuatroEspacios_NoAbrenCerca()
	{
		var entrada = "Usa ```inline``` aqui\n    ```indentado 4 espacios";
		Assert.Equal(entrada, Exportacion.BalancearCercas(entrada));
	}

	[Fact]
	public void BalancearCercas_CierraConLargoMayorOIgual()
	{
		var entrada = "```csharp\nint a = 1;\n````";
		Assert.Equal(entrada, Exportacion.BalancearCercas(entrada));
	}

	[Fact]
	public void ArmarMarkdown_OmiteRolesInvalidosYVaciosYNormalizaCrLf()
	{
		var servicio = new Exportacion(Options.Create(new ExportacionOptions()));
		var mensajes = new List<MensajeChat>
		{
			new("system", "ignorar"),
			new("user", "   \r\n "),
			new("user", "Hola\r\nmundo"),
			new("assistant", "```py\r\nprint(1)")
		};

		var md = servicio.ArmarMarkdown(mensajes);

		Assert.Equal("## Usuario\n\nHola\nmundo\n\n## Asistente\n\n```py\nprint(1)\n```\n", md);
	}

	[Fact]
	public void SlugTitulo_LimpiaAcentosSimbolosLongitudYReservados()
	{
		Assert.Equal("guia-linq-en-c", Exportacion.SlugTitulo("  Guía LINQ en C#!  "));
		Assert.Equal("charla", Exportacion.SlugTitulo("/// ***"));
		Assert.Equal("con-charla", Exportacion.SlugTitulo("CON"));

		var largo = Exportacion.SlugTitulo(new string('a', 80));
		Assert.Equal(60, largo.Length);
	}

	[Fact]
	public async Task GuardarYRenombrarPorId_CreaActualizaRenombraYRespetaV1()
	{
		var tempDir = Path.Combine(Path.GetTempPath(), "OllamaClient.Tests_" + Guid.NewGuid().ToString("N"));
		Directory.CreateDirectory(tempDir);
		try
		{
			var servicio = new Exportacion(Options.Create(new ExportacionOptions()), tempDir);

			var creada = await servicio.GuardarAsync("## Usuario\n\nHola\n", "Mi charla", null, CancellationToken.None);
			Assert.Equal($"{creada.Id}_mi-charla.md", creada.Archivo);
			Assert.True(File.Exists(creada.Ruta));

			var renombrada = await servicio.GuardarAsync("## Usuario\n\nHola editado\n", "Nuevo título", creada.Id, CancellationToken.None);
			Assert.Equal(creada.Id, renombrada.Id);
			Assert.Equal($"{creada.Id}_nuevo-titulo.md", renombrada.Archivo);
			Assert.False(File.Exists(creada.Ruta));
			Assert.True(File.Exists(renombrada.Ruta));

			// Archivo v1 sin slug de título
			const string idV1 = "2026-11-14_19-30-12";
			var rutaV1 = Path.Combine(tempDir, $"{idV1}.md");
			await File.WriteAllTextAsync(rutaV1, "## Usuario\n\nVieja\n");
			File.SetLastWriteTime(rutaV1, DateTime.Now.AddMinutes(-5));

			var lista = servicio.ListarCharlas();
			Assert.Equal(2, lista.Count);
			Assert.Equal(creada.Id, lista[0].Id);
			Assert.Equal(idV1, lista[1].Id);
			Assert.Equal(idV1, lista[1].Titulo);

			// Actualizar archivo v1 lo migra a v2 con el mismo ID y borra el .md v1
			var migrada = await servicio.GuardarAsync("## Usuario\n\nActualizada\n", "Charla v1", idV1, CancellationToken.None);
			Assert.Equal(idV1, migrada.Id);
			Assert.False(File.Exists(rutaV1));
			Assert.True(File.Exists(migrada.Ruta));
		}
		finally
		{
			if (Directory.Exists(tempDir))
				Directory.Delete(tempDir, recursive: true);
		}
	}

	[Fact]
	public void ParsearMarkdown_IgnoraEncabezadosDentroDeCercasYPreservaSaltosInternos()
	{
		const string md = """
			## Usuario

			Linea 1

			Linea 2

			## Asistente

			Ejemplo en markdown:

			````markdown
			## Usuario
			Falso usuario
			```
			## Asistente
			```
			````

			~~~text
			## Asistente
			~~~

			Fin de respuesta
			""";

		var mensajes = Exportacion.ParsearMarkdown(md);

		Assert.Equal(2, mensajes.Count);
		Assert.Equal("user", mensajes[0].Role);
		Assert.Equal("Linea 1\n\nLinea 2", mensajes[0].Content);
		Assert.Equal("assistant", mensajes[1].Role);
		Assert.Contains("## Usuario\nFalso usuario", mensajes[1].Content);
		Assert.Contains("Fin de respuesta", mensajes[1].Content);
	}
}
