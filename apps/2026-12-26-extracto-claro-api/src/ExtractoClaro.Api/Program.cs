using System.Globalization;
using System.Text;
using System.Text.Json.Serialization;
using ExtractoClaro.Api.Dominio;
using Microsoft.Extensions.Options;

const long TamanoMaximo = 2 * 1024 * 1024;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddProblemDetails();
builder.Services.Configure<OpcionesCategorias>(builder.Configuration.GetSection("Categorias"));
builder.Services.AddSingleton(sp => new AnalizadorExtracto(sp.GetRequiredService<IOptions<OpcionesCategorias>>().Value));
builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));

var app = builder.Build();
app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseDefaultFiles();
app.UseStaticFiles();

// Sin cookies ni sesión no hay nada que un formulario ajeno pueda aprovechar: el token antifalsificación sobra.
var extractos = app.MapGroup("/api/extractos").DisableAntiforgery();

extractos.MapPost("/analisis", (IFormCollection formulario, AnalizadorExtracto analizador) =>
    Procesar(formulario, analizador, analisis => Results.Ok(analisis)));

extractos.MapPost("/categorizado", (IFormCollection formulario, AnalizadorExtracto analizador) =>
    Procesar(formulario, analizador, analisis =>
    {
        // Con BOM, Excel reconoce las tildes.
        var bytes = Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(ExportadorCsv.Exportar(analisis.Movimientos)));
        return Results.File(bytes.ToArray(), "text/csv; charset=utf-8", "extracto-categorizado.csv");
    }));

app.MapGet("/api/categorias", (IOptions<OpcionesCategorias> opciones) => opciones.Value.Reglas);

app.Run();

static async Task<IResult> Procesar(
    IFormCollection formulario, AnalizadorExtracto analizador, Func<AnalisisExtracto, IResult> responder)
{
    var archivo = formulario.Files["archivo"];
    if (archivo is null) return Invalido("archivo", "Adjunta el extracto en el campo \"archivo\".");
    if (archivo.Length > TamanoMaximo) return Invalido("archivo", "El archivo supera el máximo de 2 MB.");

    var umbral = AnalizadorExtracto.UmbralHormigaPorDefecto;
    var textoUmbral = formulario["umbralHormiga"].ToString();
    if (textoUmbral.Length > 0
        && (!decimal.TryParse(textoUmbral, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out umbral) || umbral <= 0))
        return Invalido("umbralHormiga", "El umbral debe ser un número mayor que cero, sin separador de miles.");

    List<ReglaCategoria> propias;
    try { propias = Categorizador.LeerReglasPropias(formulario["regla"].OfType<string>()); }
    catch (ExtractoInvalidoException e) { return Invalido("regla", e.Message); }

    using var memoria = new MemoryStream();
    await archivo.CopyToAsync(memoria);
    try
    {
        var texto = Texto.Decodificar(memoria.ToArray());
        return responder(analizador.Analizar(texto, propias, umbral));
    }
    catch (ExtractoInvalidoException e) { return Invalido("archivo", e.Message); }
}

static IResult Invalido(string campo, string mensaje) =>
    Results.ValidationProblem(new Dictionary<string, string[]> { [campo] = [mensaje] }, title: "No se pudo procesar el extracto.");

public partial class Program;
