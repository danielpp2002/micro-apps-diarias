using System.Text;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Options;
using PagoGuardias.Api;
using PagoGuardias.Api.Dominio;

var builder = WebApplication.CreateBuilder(args);
builder.WebHost.ConfigureKestrel(o => o.Limits.MaxRequestBodySize = 4 * 1024 * 1024);
builder.Services.AddProblemDetails();
builder.Services.AddOptions<Normas>().BindConfiguration("Normas")
    .Validate(n => n.SonValidas(), "La sección \"Normas\" está incompleta o sus vigencias no van en orden.")
    .ValidateOnStart();
builder.Services.AddSingleton(sp => sp.GetRequiredService<IOptions<Normas>>().Value);
builder.Services.AddSingleton<Liquidador>();
builder.Services.ConfigureHttpJsonOptions(o =>
{
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
    o.SerializerOptions.Converters.Add(new HoraJsonConverter());
});
// En desarrollo, un JSON mal escrito también debe responder 400 y no 500.
builder.Services.Configure<RouteHandlerOptions>(o => o.ThrowOnBadRequest = false);

var app = builder.Build();
app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseDefaultFiles();
app.UseStaticFiles();

var api = app.MapGroup("/api").AddEndpointFilter(async (contexto, siguiente) =>
{
    try { return await siguiente(contexto); }
    catch (SolicitudInvalidaException e)
    {
        return Results.ValidationProblem(
            new Dictionary<string, string[]> { [e.Campo] = [e.Message] }, title: "No se pudo calcular el pago.");
    }
});

api.MapGet("/normas", (Normas normas) => normas);

api.MapPost("/calendarios", (SolicitudCalendario solicitud, Normas normas) =>
{
    var calendario = LectorCalendario.Leer(Validador.ValidarCalendario(solicitud.Calendario), normas.PrimerDia);
    return new { calendario.Personas, calendario.Guardias, calendario.Ignorados };
});

api.MapPost("/pagos", (Solicitud solicitud, Liquidador liquidador) => liquidador.Liquidar(solicitud));

api.MapPost("/pagos/csv", (Solicitud solicitud, Liquidador liquidador) =>
{
    // Con BOM, Excel reconoce las tildes.
    byte[] bytes = [.. Encoding.UTF8.GetPreamble(), .. Encoding.UTF8.GetBytes(ExportadorCsv.Exportar(liquidador.Liquidar(solicitud)))];
    return Results.File(bytes, "text/csv; charset=utf-8", "pago-guardias.csv");
});

app.Run();

public record SolicitudCalendario(string? Calendario);

public partial class Program;
