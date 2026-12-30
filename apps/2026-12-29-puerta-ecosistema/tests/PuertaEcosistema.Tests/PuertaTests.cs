using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;

namespace PuertaEcosistema.Tests;

/// <summary>Puerta real delante de una API real en un puerto libre, con un catálogo temporal.</summary>
public sealed class EntornoPuerta : IAsyncLifetime
{
    private readonly string carpeta = Directory.CreateTempSubdirectory("puerta-").FullName;
    private WebApplication api = null!;
    private WebApplicationFactory<Program> fabrica = null!;

    public HttpClient Cliente { get; private set; } = null!;

    public async Task InitializeAsync()
    {
        var builder = WebApplication.CreateBuilder();
        builder.WebHost.UseUrls("http://127.0.0.1:0");
        api = builder.Build();
        api.MapGet("/", (HttpContext c) =>
        {
            c.Response.Headers.ETag = "\"original\"";
            return Results.Content("<html><body>API ñandú</body></html>", "text/html; charset=utf-8");
        });
        api.MapGet("/api/eco", (HttpContext c) => Results.Ok(new { ruta = c.Request.Path.Value, consulta = c.Request.QueryString.Value }));
        api.MapPost("/api/eco", async (HttpRequest p) => Results.Text(await new StreamReader(p.Body).ReadToEndAsync()));
        api.MapGet("/api/malo", () => Results.Problem("dato inválido", statusCode: 400));
        await api.StartAsync();

        // Un puerto que se abrió y se cerró: nadie escucha ahí.
        var libre = new System.Net.Sockets.TcpListener(IPAddress.Loopback, 0);
        libre.Start();
        var apagado = ((IPEndPoint)libre.LocalEndpoint).Port;
        libre.Stop();

        Pagina("centro", "<html><body>Centro</body></html>");
        Pagina("tablero", "<html><body>Tablero</body></html>");
        File.WriteAllText(Path.Combine(carpeta, "web", "tablero", "app.js"), "tablero()");
        File.WriteAllText(Path.Combine(carpeta, "web", "centro", "centro.js"), "centro()");
        var catalogo = Path.Combine(carpeta, "catalogo.json");
        object App(string id, string tipo, int? puerto = null) =>
            new { id, nombre = "App " + id, carpeta = id, tipo, grupo = "g", tecnologia = "t", descripcion = "d", puerto };
        File.WriteAllText(catalogo, JsonSerializer.Serialize(new
        {
            apps = new[]
            {
                App("centro", "nucleo"), App("tablero", "web"), App("sin-compilar", "web"),
                App("viva", "api", new Uri(api.Urls.First()).Port), App("apagada", "api", apagado), App("suite", "pruebas"),
            },
        }), Encoding.UTF8);

        fabrica = new WebApplicationFactory<Program>().WithWebHostBuilder(b => b
            .UseSetting("Ecosistema:Catalogo", catalogo)
            .UseSetting("Ecosistema:Web", Path.Combine(carpeta, "web")));
        Cliente = fabrica.CreateClient(new() { AllowAutoRedirect = false });
    }

    private void Pagina(string id, string html)
    {
        Directory.CreateDirectory(Path.Combine(carpeta, "web", id));
        File.WriteAllText(Path.Combine(carpeta, "web", id, "index.html"), html);
    }

    public async Task DisposeAsync()
    {
        await fabrica.DisposeAsync();
        await api.DisposeAsync();
        Directory.Delete(carpeta, recursive: true);
    }
}

public class PuertaTests(EntornoPuerta entorno) : IClassFixture<EntornoPuerta>
{
    private readonly HttpClient cliente = entorno.Cliente;

    [Fact]
    public async Task La_raiz_entrega_el_centro_sin_barra()
    {
        Assert.Equal("<html><body>Centro</body></html>", await cliente.GetStringAsync("/"));
        Assert.Equal("centro()", await cliente.GetStringAsync("/centro.js"));
    }

    [Theory]
    [InlineData("/apps/tablero/")]
    [InlineData("/apps/tablero/index.html")]
    [InlineData("/apps/tablero/?empresa=Acme")]
    public async Task Las_paginas_llevan_la_barra(string ruta) =>
        Assert.Equal($"<html><body>Tablero{Barra.Script}</body></html>", await cliente.GetStringAsync(ruta));

    [Fact]
    public async Task Los_recursos_se_entregan_tal_cual()
    {
        var r = await cliente.GetAsync("/apps/tablero/app.js");
        Assert.Equal("text/javascript", r.Content.Headers.ContentType!.MediaType);
        Assert.Equal("tablero()", await r.Content.ReadAsStringAsync());
        Assert.Equal(HttpStatusCode.OK, (await cliente.GetAsync("/ecosistema/barra.js")).StatusCode);
    }

    [Theory]
    [InlineData("/apps/tablero?empresa=A%20B", "/apps/tablero/?empresa=A%20B")]
    [InlineData("/apps/viva", "/apps/viva/")]
    public async Task Sin_barra_final_redirige_y_conserva_los_datos(string ruta, string destino)
    {
        var r = await cliente.GetAsync(ruta);
        Assert.Equal(HttpStatusCode.TemporaryRedirect, r.StatusCode);
        Assert.Equal(destino, r.Headers.Location!.OriginalString);
    }

    [Fact]
    public async Task El_proxy_quita_el_prefijo_y_conserva_la_consulta()
    {
        var eco = await cliente.GetFromJsonAsync<JsonElement>("/apps/viva/api/eco?ciudad=bogota&placa=ABC%20123");
        Assert.Equal("/api/eco", eco.GetProperty("ruta").GetString());
        Assert.Equal("?ciudad=bogota&placa=ABC%20123", eco.GetProperty("consulta").GetString());
    }

    [Fact]
    public async Task El_proxy_reenvia_el_cuerpo_y_los_errores_de_la_api()
    {
        var r = await cliente.PostAsync("/apps/viva/api/eco", new StringContent("hola"));
        Assert.Equal("hola", await r.Content.ReadAsStringAsync());

        var malo = await cliente.GetAsync("/apps/viva/api/malo");
        Assert.Equal(HttpStatusCode.BadRequest, malo.StatusCode);
        Assert.Contains("dato inv", await malo.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task La_pagina_de_una_api_tambien_lleva_la_barra()
    {
        var r = await cliente.GetAsync("/apps/viva/");
        Assert.Equal($"<html><body>API ñandú{Barra.Script}</body></html>", await r.Content.ReadAsStringAsync());
        Assert.Null(r.Headers.ETag);
    }

    [Fact]
    public async Task Una_api_apagada_dice_como_encenderla()
    {
        var r = await cliente.GetAsync("/apps/apagada/api/x");
        Assert.Equal(HttpStatusCode.BadGateway, r.StatusCode);
        var problema = await r.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("App apagada está apagada", problema.GetProperty("title").GetString());
    }

    [Theory]
    [InlineData("/apps/sin-compilar/", HttpStatusCode.ServiceUnavailable)]
    [InlineData("/apps/no-existe/", HttpStatusCode.NotFound)]
    [InlineData("/apps/suite/", HttpStatusCode.NotFound)]
    [InlineData("/apps/tablero/..%2f..%2fcatalogo.json", HttpStatusCode.NotFound)]
    public async Task Lo_que_no_se_puede_abrir_responde_con_error(string ruta, HttpStatusCode codigo) =>
        Assert.Equal(codigo, (await cliente.GetAsync(ruta)).StatusCode);

    [Fact]
    public async Task El_catalogo_publico_no_incluye_el_nucleo()
    {
        var apps = await cliente.GetFromJsonAsync<List<JsonElement>>("/ecosistema/catalogo");
        Assert.Equal(["tablero", "sin-compilar", "viva", "apagada", "suite"], apps!.Select(a => a.GetProperty("id").GetString()));
        Assert.Equal("/apps/tablero/", apps![0].GetProperty("ruta").GetString());
        Assert.Equal(JsonValueKind.Null, apps[4].GetProperty("ruta").ValueKind);
    }

    [Fact]
    public async Task El_estado_distingue_lo_encendido_de_lo_apagado()
    {
        var estado = await cliente.GetFromJsonAsync<List<EstadoApp>>("/ecosistema/estado");
        Assert.Equal(
            [new("tablero", true, "Lista"), new("sin-compilar", false, "Sin compilar"), new("viva", true, "Encendida"), new("apagada", false, "Apagada")],
            estado);
    }

    [Fact]
    public async Task Solo_atiende_peticiones_dirigidas_a_este_computador()
    {
        var peticion = new HttpRequestMessage(HttpMethod.Get, "/ecosistema/catalogo") { Headers = { Host = "otro-sitio.example" } };
        Assert.Equal(HttpStatusCode.BadRequest, (await cliente.SendAsync(peticion)).StatusCode);
    }
}
