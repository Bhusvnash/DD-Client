# 08 · Build y publicación

## Compilar para cada sistema

Desde la raíz del repositorio. Primero se compila la SPA (React + Vite) hacia `wwwroot`; después se publica el servidor. Se puede publicar para ambos SO desde cualquiera de los dos (hace falta internet la primera vez para bajar los paquetes de runtime).

```
cd frontend
npm ci
npm run build
cd ..
dotnet publish app/OllamaClient -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -o dist/win-x64
dotnet publish app/OllamaClient -c Release -r linux-x64 --self-contained true -p:PublishSingleFile=true -o dist/linux-x64
```

`npm run build` vacía `app/OllamaClient/wwwroot` y deja el `index.html` de la SPA. Sin ese paso, el zip no incluye la interfaz.

- `--self-contained true`: incluye .NET, el usuario no necesita instalarlo.
- `PublishSingleFile=true`: el código queda en un único ejecutable.
- **No** uses `PublishTrimmed` ni AOT en v1: las APIs mínimas con JSON usan reflexión y el recorte puede romperlas.

Resultado esperado en cada carpeta:

```
dist/win-x64/
├─ OllamaClient.exe
└─ wwwroot/
dist/linux-x64/
├─ OllamaClient
└─ wwwroot/
```

`wwwroot` se publica **junto** al ejecutable (no dentro de él). Por eso la release es un zip con ambos.

## Detalle importante: dónde busca `wwwroot` el ejecutable

Un ejecutable publicado toma como raíz de contenido el directorio desde el que se lanza, no el de su ubicación. Si lo abres con doble clic o desde otra carpeta, no encontraría `wwwroot`. La solución es fijar la raíz a la carpeta del ejecutable cuando exista `wwwroot` allí:

```csharp
var raizApp = AppContext.BaseDirectory;
var builder = WebApplication.CreateBuilder(new WebApplicationOptions
{
    Args = args,
    // Publicado: wwwroot está junto al ejecutable. En desarrollo (dotnet run) se usa el valor por defecto.
    ContentRootPath = Directory.Exists(Path.Combine(raizApp, "wwwroot")) ? raizApp : null
});
```

(Fragmento sin compilar; confírmalo en la primera publicación.)

## Empaquetar

```
cd dist
zip -r OllamaClient-v1.0.0-linux-x64.zip linux-x64
```

En Windows: `Compress-Archive -Path dist\win-x64 -DestinationPath dist\OllamaClient-v1.0.0-win-x64.zip`.

Nombre sugerido: `OllamaClient-vX.Y.Z-<so>-x64.zip`.

## Probar la release (manual, a cargo tuyo)

1. **Linux:** descomprime, `chmod +x OllamaClient`, ejecútalo desde **otra carpeta** (ej. `~`) para comprobar la raíz de contenido.
2. **Windows 11:** descomprime y ejecuta `OllamaClient.exe`. Si aparece SmartScreen, es normal en un ejecutable sin firmar: "Más información → Ejecutar de todas formas". Documéntalo en el README.
3. En ambos: abre `http://127.0.0.1:5750`, chatea, exporta y revisa el `.md` en la carpeta de documentos.

## Publicar en GitHub

1. Repositorio público con `README.md`, `LICENSE` (MIT propuesta) y `.gitignore`.
2. README en español: qué es, requisitos (Ollama + un modelo), descarga, cómo ejecutarlo en Windows y Linux, dónde se guardan las exportaciones, limitaciones conocidas.
3. Etiqueta de versión y release:
   - Etiqueta `v1.0.0`.
   - Adjunta los dos zips a la release (desde la web de GitHub, o con `gh release create v1.0.0 dist/*.zip` si tienes la CLI `gh`).
4. Añade a la sección de limitaciones lo de RF-11 (el aviso al cerrar pestaña usa el diálogo nativo del navegador).

## Mejora posible (no entra en v1)

Embeber `wwwroot` dentro del ejecutable para entregar un único archivo por SO. Requiere el paquete `Microsoft.Extensions.FileProviders.Embedded` y un proveedor de archivos incrustados. Hasta entonces, el zip con ejecutable + `wwwroot` es la distribución oficial.
