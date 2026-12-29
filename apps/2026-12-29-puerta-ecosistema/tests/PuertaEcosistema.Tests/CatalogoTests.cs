namespace PuertaEcosistema.Tests;

public class CatalogoTests
{
    private static string App(string id, string tipo = "web", string extra = "") =>
        $$"""{"id":"{{id}}","nombre":"N","carpeta":"c","tipo":"{{tipo}}","grupo":"g","tecnologia":"t","descripcion":"d"{{extra}}}""";

    private static Catalogo Leer(params string[] apps) =>
        Catalogo.Interpretar($$"""{"apps":[{{string.Join(",", apps)}}]}""");

    [Theory]
    [InlineData("web", "", "/apps/a/")]
    [InlineData("api", ",\"puerto\":5000", "/apps/a/")]
    [InlineData("pruebas", "", null)]
    [InlineData("nucleo", "", null)]
    public void Solo_las_apps_que_se_abren_tienen_ruta(string tipo, string extra, string? ruta) =>
        Assert.Equal(ruta, Leer(App("a", tipo, extra)).Apps.Single().Ruta);

    [Theory]
    [InlineData("")]
    [InlineData("Mayus")]
    [InlineData("../fuera")]
    [InlineData("con espacio")]
    public void Rechaza_ids_que_no_sirven_en_una_ruta(string id) =>
        Assert.Contains("Id inválido", Assert.Throws<InvalidDataException>(() => Leer(App(id))).Message);

    [Theory]
    [InlineData("")]
    [InlineData(",\"puerto\":0")]
    [InlineData(",\"puerto\":70000")]
    public void Una_api_necesita_un_puerto_valido(string extra) =>
        Assert.Contains("puerto", Assert.Throws<InvalidDataException>(() => Leer(App("a", "api", extra))).Message);

    [Fact]
    public void Rechaza_ids_y_puertos_repetidos()
    {
        Assert.Contains("id \"a\"", Assert.Throws<InvalidDataException>(() => Leer(App("a"), App("a"))).Message);
        Assert.Contains("puerto \"5000\"", Assert.Throws<InvalidDataException>(() =>
            Leer(App("a", "api", ",\"puerto\":5000"), App("b", "api", ",\"puerto\":5000"))).Message);
    }

    [Fact]
    public void Todas_las_apps_del_repositorio_estan_en_el_catalogo()
    {
        var ruta = Catalogo.BuscarHaciaArriba(AppContext.BaseDirectory, Path.Combine("ecosistema", "catalogo.json"))!;
        var carpetaApps = Path.Combine(Path.GetDirectoryName(ruta)!, "..", "apps");
        // Solo carpetas con README: así no cuentan restos locales de otra rama (target, node_modules).
        var enDisco = Directory.GetDirectories(carpetaApps)
            .Where(d => File.Exists(Path.Combine(d, "README.md")))
            .Select(Path.GetFileName).Order();

        Assert.Equal(enDisco, Catalogo.Leer(ruta).Apps.Select(a => a.Carpeta).Order());
    }

    [Theory]
    [InlineData("<html><body><p>x</p></BODY></html>", "<html><body><p>x</p>{0}</BODY></html>")]
    [InlineData("<p>sin cuerpo</p>", "<p>sin cuerpo</p>{0}")]
    public void La_barra_va_antes_de_cerrar_el_cuerpo(string html, string esperado) =>
        Assert.Equal(string.Format(esperado, Barra.Script), Barra.Insertar(html));
}
