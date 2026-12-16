using System.Globalization;
using System.Runtime.InteropServices;
using OllamaClient.Models;

namespace OllamaClient.Services;

/// <summary>
/// Lee métricas de CPU y memoria RAM del sistema operativo (Windows y Linux).
/// </summary>
public sealed class RecursosSistema
{
	public Task<RecursosSistemaInfo> ObtenerAsync(CancellationToken ct)
	{
		if (OperatingSystem.IsWindows())
			return ObtenerWindowsAsync(ct);

		if (OperatingSystem.IsLinux())
			return ObtenerLinuxAsync(ct);

		throw new PlatformNotSupportedException("Sistema operativo no soportado para leer métricas de recursos.");
	}

	private static async Task<RecursosSistemaInfo> ObtenerWindowsAsync(CancellationToken ct)
	{
		var (idle1, kernel1, user1) = LeerTiemposWindows();
		await Task.Delay(150, ct);
		var (idle2, kernel2, user2) = LeerTiemposWindows();

		var deltaIdle = idle2 - idle1;
		var deltaKernel = kernel2 - kernel1;
		var deltaUser = user2 - user1;
		// En Windows kernelTime incluye idleTime.
		var deltaTotal = deltaKernel + deltaUser;
		var cpu = deltaTotal == 0
			? 0.0
			: (1.0 - (double)deltaIdle / deltaTotal) * 100.0;

		var memoria = new MemoryStatusEx { dwLength = (uint)Marshal.SizeOf<MemoryStatusEx>() };
		if (!GlobalMemoryStatusEx(ref memoria))
			throw new IOException($"No se pudo leer la memoria del sistema (código {Marshal.GetLastWin32Error()}).");

		var totalBytes = (long)memoria.ullTotalPhys;
		var disponibleBytes = (long)memoria.ullAvailPhys;
		var usadaBytes = Math.Max(0L, totalBytes - disponibleBytes);
		var ramPorcentaje = totalBytes > 0 ? (double)usadaBytes / totalBytes * 100.0 : 0.0;

		return new RecursosSistemaInfo(
			NormalizarPorcentaje(cpu),
			usadaBytes,
			totalBytes,
			NormalizarPorcentaje(ramPorcentaje));
	}

	private static async Task<RecursosSistemaInfo> ObtenerLinuxAsync(CancellationToken ct)
	{
		var (idle1, total1) = LeerCpuLinux(await File.ReadAllLinesAsync("/proc/stat", ct));
		await Task.Delay(150, ct);
		var (idle2, total2) = LeerCpuLinux(await File.ReadAllLinesAsync("/proc/stat", ct));

		var deltaIdle = idle2 - idle1;
		var deltaTotal = total2 - total1;
		var cpu = deltaTotal == 0
			? 0.0
			: (1.0 - (double)deltaIdle / deltaTotal) * 100.0;

		var memLineas = await File.ReadAllLinesAsync("/proc/meminfo", ct);
		var (usadaBytes, totalBytes) = LeerMemoriaLinux(memLineas);
		var ramPorcentaje = totalBytes > 0 ? (double)usadaBytes / totalBytes * 100.0 : 0.0;

		return new RecursosSistemaInfo(
			NormalizarPorcentaje(cpu),
			usadaBytes,
			totalBytes,
			NormalizarPorcentaje(ramPorcentaje));
	}

	private static (ulong Idle, ulong Total) LeerCpuLinux(string[] lineas)
	{
		var lineaCpu = lineas.FirstOrDefault(l => l.StartsWith("cpu ", StringComparison.Ordinal))
			?? throw new IOException("No se encontró la línea cpu en /proc/stat.");

		var partes = lineaCpu.Split(' ', StringSplitOptions.RemoveEmptyEntries);
		if (partes.Length < 5)
			throw new IOException("Formato inesperado en /proc/stat.");

		ulong total = 0;
		for (var i = 1; i < partes.Length; i++)
		{
			if (ulong.TryParse(partes[i], NumberStyles.Integer, CultureInfo.InvariantCulture, out var valor))
				total += valor;
		}

		var idle = ulong.Parse(partes[4], CultureInfo.InvariantCulture);
		if (partes.Length > 5 && ulong.TryParse(partes[5], NumberStyles.Integer, CultureInfo.InvariantCulture, out var iowait))
			idle += iowait;

		return (idle, total);
	}

	private static (long UsadaBytes, long TotalBytes) LeerMemoriaLinux(string[] lineas)
	{
		long? memTotalKb = null;
		long? memAvailableKb = null;
		long memFreeKb = 0;
		long buffersKb = 0;
		long cachedKb = 0;

		foreach (var linea in lineas)
		{
			var dosPuntos = linea.IndexOf(':');
			if (dosPuntos <= 0)
				continue;

			var clave = linea[..dosPuntos];
			var resto = linea[(dosPuntos + 1)..].Trim();
			var finNumero = resto.IndexOf(' ');
			var numeroTexto = finNumero > 0 ? resto[..finNumero] : resto;
			if (!long.TryParse(numeroTexto, NumberStyles.Integer, CultureInfo.InvariantCulture, out var kb))
				continue;

			switch (clave)
			{
				case "MemTotal":
					memTotalKb = kb;
					break;
				case "MemAvailable":
					memAvailableKb = kb;
					break;
				case "MemFree":
					memFreeKb = kb;
					break;
				case "Buffers":
					buffersKb = kb;
					break;
				case "Cached":
					cachedKb = kb;
					break;
			}
		}

		if (memTotalKb is null or <= 0)
			throw new IOException("No se pudo leer MemTotal desde /proc/meminfo.");

		var disponibleKb = memAvailableKb ?? (memFreeKb + buffersKb + cachedKb);
		var totalBytes = memTotalKb.Value * 1024L;
		var usadaBytes = Math.Max(0L, (memTotalKb.Value - disponibleKb) * 1024L);
		return (usadaBytes, totalBytes);
	}

	private static double NormalizarPorcentaje(double valor) =>
		Math.Round(Math.Clamp(valor, 0.0, 100.0), 1, MidpointRounding.AwayFromZero);

	private static (ulong Idle, ulong Kernel, ulong User) LeerTiemposWindows()
	{
		if (!GetSystemTimes(out var idle, out var kernel, out var user))
			throw new IOException($"No se pudo leer el uso de CPU (código {Marshal.GetLastWin32Error()}).");

		return (idle.ToUInt64(), kernel.ToUInt64(), user.ToUInt64());
	}

	[DllImport("kernel32.dll", SetLastError = true)]
	private static extern bool GetSystemTimes(out FileTime idleTime, out FileTime kernelTime, out FileTime userTime);

	[DllImport("kernel32.dll", SetLastError = true)]
	[return: MarshalAs(UnmanagedType.Bool)]
	private static extern bool GlobalMemoryStatusEx(ref MemoryStatusEx lpBuffer);

	[StructLayout(LayoutKind.Sequential)]
	private struct FileTime
	{
		public uint Low;
		public uint High;

		public ulong ToUInt64() => ((ulong)High << 32) | Low;
	}

	[StructLayout(LayoutKind.Sequential)]
	private struct MemoryStatusEx
	{
		public uint dwLength;
		public uint dwMemoryLoad;
		public ulong ullTotalPhys;
		public ulong ullAvailPhys;
		public ulong ullTotalPageFile;
		public ulong ullAvailPageFile;
		public ulong ullTotalVirtual;
		public ulong ullAvailVirtual;
		public ulong ullAvailExtendedVirtual;
	}
}
