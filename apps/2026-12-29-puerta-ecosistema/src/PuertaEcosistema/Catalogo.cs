using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;

namespace PuertaEcosistema;

[JsonConverter(typeof(JsonStringEnumConverter<TipoApp>))]
public enum TipoApp
{
    /// <summary>Puerta y centro: sostienen el ecosistema, no se listan como apps.</summary>
    Nucleo,
    /// <summary>Página compilada que la puerta sirve desde disco.</summary>
    Web,
    /// <summary>Proceso propio en un puerto local, detrás del proxy.</summary>
    Api,
    /// <summary>Suite de pruebas: aparece en el catálogo, pero no se abre.</summary>
    Pruebas,
}

public sealed record AppEcosistema(
    string Id,
    string Nombre,
    string Carpeta,
    TipoApp Tipo,
    string Grupo,
    string Tecnologia,
    string Descripcion,
    int? Puerto = null)
{
    /// <summary>Ruta pública de la app; null si no se abre en el navegador.</summary>
    public string? Ruta => Tipo is TipoApp.Web or TipoApp.Api ? $"/apps/{Id}/" : null;
}

public sealed partial class Catalogo
{
    public const string IdCentro = "centro";

    private static readonly JsonSerializerOptions Opciones = new(JsonSerializerDefaults.Web);

    private Catalogo(IReadOnlyList<AppEcosistema> apps) => Apps = apps;

    public IReadOnlyList<AppEcosistema> Apps { get; }

    public IEnumerable<AppEcosistema> DeTipo(TipoApp tipo) => Apps.Where(a => a.Tipo == tipo);

    public static Catalogo Leer(string ruta) => Interpretar(File.ReadAllText(ruta));

    /// <summary>Falla al arrancar si el catálogo está mal, en vez de dejar una app inalcanzable.</summary>
    public static Catalogo Interpretar(string json)
    {
        var apps = JsonSerializer.Deserialize<Contenido>(json, Opciones)?.Apps
            ?? throw new InvalidDataException("El catálogo no tiene la lista \"apps\".");

        foreach (var app in apps)
        {
            if (app.Id is null || !IdValido().IsMatch(app.Id))
                throw new InvalidDataException($"Id inválido en el catálogo: \"{app.Id}\". Usa minúsculas, números y guiones.");
            if (app.Tipo == TipoApp.Api && app.Puerto is null or < 1 or > 65535)
                throw new InvalidDataException($"La API \"{app.Id}\" necesita un puerto entre 1 y 65535.");
        }
        SinRepetir(apps.Select(a => a.Id), "id");
        SinRepetir(apps.Where(a => a.Puerto is not null).Select(a => a.Puerto.ToString()!), "puerto");
        return new Catalogo(apps);
    }

    private static void SinRepetir(IEnumerable<string> valores, string campo)
    {
        var repetido = valores.GroupBy(v => v).FirstOrDefault(g => g.Count() > 1);
        if (repetido is not null)
            throw new InvalidDataException($"El {campo} \"{repetido.Key}\" está repetido en el catálogo.");
    }

    /// <summary>Busca un archivo o carpeta del repositorio subiendo desde la carpeta indicada.</summary>
    public static string? BuscarHaciaArriba(string desde, string relativa)
    {
        for (var dir = new DirectoryInfo(desde); dir is not null; dir = dir.Parent)
        {
            var candidata = Path.Combine(dir.FullName, relativa);
            if (Path.Exists(candidata)) return candidata;
        }
        return null;
    }

    [GeneratedRegex("^[a-z0-9]+(-[a-z0-9]+)*$")]
    private static partial Regex IdValido();

    private sealed record Contenido(List<AppEcosistema> Apps);
}
