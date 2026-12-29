using Microsoft.AspNetCore.Http.Extensions;
using Microsoft.Extensions.FileProviders;
using PuertaEcosistema;
using Yarp.ReverseProxy.Forwarder;

var builder = WebApplication.CreateBuilder(args);

var rutaCatalogo = builder.Configuration["Ecosistema:Catalogo"] is { Length: > 0 } configurado
    ? configurado
    : Catalogo.BuscarHaciaArriba(builder.Environment.ContentRootPath, Path.Combine("ecosistema", "catalogo.json"))
      ?? throw new FileNotFoundException("No se encontró ecosistema/catalogo.json. Indícalo en Ecosistema:Catalogo.");
var rutaWeb = builder.Configuration["Ecosistema:Web"] is { Length: > 0 } web
    ? web
    : Path.Combine(Path.GetDirectoryName(Path.GetFullPath(rutaCatalogo))!, ".salida", "web");

var catalogo = Catalogo.Leer(rutaCatalogo);
var paginas = new PaginasWeb(rutaWeb);
Directory.CreateDirectory(paginas.Raiz);
var (rutas, clusters) = Proxy.Configurar(catalogo);

builder.Services.AddProblemDetails();
builder.Services.AddSingleton(catalogo);
builder.Services.AddSingleton(paginas);
builder.Services.AddSingleton<RevisorEstado>();
builder.Services.AddHttpClient(RevisorEstado.Cliente, c => c.Timeout = TimeSpan.FromSeconds(2));
builder.Services.AddReverseProxy().LoadFromMemory(rutas, clusters).AddTransforms(Proxy.AgregarBarra);

var app = builder.Build();

// wwwroot (la barra) y los recursos de las páginas compiladas. Los index.html van aparte, con la barra.
app.UseStaticFiles();
using var archivosWeb = new PhysicalFileProvider(paginas.Raiz);
app.UseWhen(c => !EsPagina(c.Request.Path), rama =>
{
    rama.UseStaticFiles(new StaticFileOptions { FileProvider = archivosWeb, RequestPath = "/apps" });
    rama.UseStaticFiles(new StaticFileOptions
    {
        FileProvider = new PhysicalFileProvider(Directory.CreateDirectory(Path.Combine(paginas.Raiz, Catalogo.IdCentro)).FullName),
    });
});
app.UseRouting();

app.MapGet("/ecosistema/catalogo", (Catalogo c) => c.Apps.Where(a => a.Tipo != TipoApp.Nucleo));
app.MapGet("/ecosistema/estado", (RevisorEstado revisor, CancellationToken ct) => revisor.RevisarAsync(ct));

app.MapGet("/", (PaginasWeb p) => Pagina(p, Catalogo.IdCentro, conBarra: false));
foreach (var w in catalogo.DeTipo(TipoApp.Web))
{
    app.MapGet($"/apps/{w.Id}/", (HttpContext c, PaginasWeb p) =>
        // El enrutador acepta la ruta con y sin barra final; sin ella fallarían los recursos relativos.
        FaltaBarra(c) ? ConBarraFinal(c) : Pagina(p, w.Id, conBarra: true));
    app.MapGet($"/apps/{w.Id}/index.html", (PaginasWeb p) => Pagina(p, w.Id, conBarra: true));
}

app.MapReverseProxy(proxy =>
{
    proxy.Use(async (c, siguiente) =>
    {
        if (FaltaBarra(c) && c.Request.Path.Value!.Count(x => x == '/') == 2)
        {
            await ConBarraFinal(c).ExecuteAsync(c);
            return;
        }
        await siguiente();
        if (c.GetForwarderErrorFeature() is { Error: not ForwarderError.RequestCanceled } && !c.Response.HasStarted)
        {
            var id = c.GetReverseProxyFeature().Route.Config.RouteId;
            var nombre = catalogo.Apps.First(a => a.Id == id).Nombre;
            await Results.Problem(
                title: $"{nombre} está apagada",
                detail: "Enciéndela con: node ecosistema/iniciar.mjs",
                statusCode: c.Response.StatusCode).ExecuteAsync(c);
        }
    });
});

app.Run();

static bool EsPagina(PathString ruta) =>
    ruta.Value!.EndsWith('/') || ruta.Value.EndsWith("/index.html", StringComparison.OrdinalIgnoreCase);

static bool FaltaBarra(HttpContext c) => !c.Request.Path.Value!.EndsWith('/');

static IResult ConBarraFinal(HttpContext c) =>
    Results.Redirect(UriHelper.BuildRelative(c.Request.PathBase, c.Request.Path + "/", c.Request.QueryString), preserveMethod: true);

static IResult Pagina(PaginasWeb paginas, string id, bool conBarra)
{
    if (paginas.Index(id) is not { } ruta)
        return Results.Problem(
            title: $"\"{id}\" no está compilada",
            detail: "Compílala con: node ecosistema/iniciar.mjs",
            statusCode: StatusCodes.Status503ServiceUnavailable);
    var html = File.ReadAllText(ruta);
    return Results.Content(conBarra ? Barra.Insertar(html) : html, "text/html; charset=utf-8");
}

/// <summary>Expuesto para las pruebas de integración con WebApplicationFactory.</summary>
public partial class Program;
