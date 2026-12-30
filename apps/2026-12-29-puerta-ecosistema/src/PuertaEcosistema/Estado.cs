namespace PuertaEcosistema;

public sealed record EstadoApp(string Id, bool Disponible, string Detalle);

/// <summary>Dice qué apps se pueden abrir ahora mismo.</summary>
public sealed class RevisorEstado(Catalogo catalogo, PaginasWeb paginas, IHttpClientFactory clientes)
{
    public const string Cliente = "estado";

    public Task<EstadoApp[]> RevisarAsync(CancellationToken ct) =>
        Task.WhenAll(catalogo.Apps.Where(a => a.Ruta is not null).Select(a => RevisarAsync(a, ct)));

    private async Task<EstadoApp> RevisarAsync(AppEcosistema app, CancellationToken ct)
    {
        if (app.Tipo == TipoApp.Web)
            return paginas.Index(app.Id) is not null
                ? new(app.Id, true, "Lista")
                : new(app.Id, false, "Sin compilar");
        try
        {
            using var respuesta = await clientes.CreateClient(Cliente).GetAsync(Proxy.Direccion(app), ct);
            return respuesta.IsSuccessStatusCode
                ? new(app.Id, true, "Encendida")
                : new(app.Id, false, $"Responde {(int)respuesta.StatusCode}");
        }
        catch (Exception e) when (e is HttpRequestException || (e is TaskCanceledException && !ct.IsCancellationRequested))
        {
            return new(app.Id, false, e is TaskCanceledException ? "No responde" : "Apagada");
        }
    }
}
