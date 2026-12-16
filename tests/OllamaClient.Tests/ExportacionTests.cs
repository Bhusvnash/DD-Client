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
}
