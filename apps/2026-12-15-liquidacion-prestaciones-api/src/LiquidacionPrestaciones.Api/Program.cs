using LiquidacionPrestaciones.Api.Dominio;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddProblemDetails();
builder.Services.AddSingleton(sp => TablaParametros.DesdeConfiguracion(sp.GetRequiredService<IConfiguration>()));
builder.Services.AddSingleton<CalculadoraPrestaciones>();

var app = builder.Build();

app.UseDefaultFiles();
app.UseStaticFiles();

var api = app.MapGroup("/api");

api.MapGet("/parametros", (TablaParametros tabla) =>
    tabla.AniosDisponibles.Select(a => tabla.Buscar(a)));

api.MapGet("/parametros/{anio:int}", (int anio, TablaParametros tabla) =>
    tabla.Buscar(anio) is { } p
        ? Results.Ok(p)
        : Results.Problem($"No hay parámetros configurados para {anio}.", statusCode: StatusCodes.Status404NotFound));

api.MapPost("/liquidaciones", (SolicitudLiquidacion solicitud, CalculadoraPrestaciones calculadora) =>
{
    try
    {
        return Results.Ok(calculadora.Calcular(solicitud));
    }
    catch (ErrorValidacion e)
    {
        return Results.ValidationProblem(e.Errores, title: e.Message);
    }
});

app.Run();

/// <summary>Expuesto para las pruebas de integración con WebApplicationFactory.</summary>
public partial class Program;
