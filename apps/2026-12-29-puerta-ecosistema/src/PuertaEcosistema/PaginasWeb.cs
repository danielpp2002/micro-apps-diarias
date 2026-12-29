namespace PuertaEcosistema;

/// <summary>Carpeta con las páginas compiladas, una subcarpeta por id del catálogo.</summary>
public sealed class PaginasWeb(string raiz)
{
    public string Raiz { get; } = Path.GetFullPath(raiz);

    /// <summary>Ruta del index.html de la app, o null si no se ha compilado.</summary>
    public string? Index(string id)
    {
        var ruta = Path.Combine(Raiz, id, "index.html");
        return File.Exists(ruta) ? ruta : null;
    }
}
