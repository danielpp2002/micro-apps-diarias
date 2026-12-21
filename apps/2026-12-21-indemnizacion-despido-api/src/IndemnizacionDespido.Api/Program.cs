using IndemnizacionDespido.Api.Dominio;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddProblemDetails();
builder.Services.AddSingleton(sp => TablaSalarioMinimo.DesdeConfiguracion(sp.GetRequiredService<IConfiguration>()));
builder.Services.AddSingleton<CalculadoraIndemnizacion>();

var app = builder.Build();

app.UseDefaultFiles();
app.UseStaticFiles();

var api = app.MapGroup("/api");

api.MapGet("/salario-minimo", (TablaSalarioMinimo tabla) => tabla.Todos);

api.MapGet("/salario-minimo/{anio:int}", (int anio, TablaSalarioMinimo tabla) =>
    tabla.Buscar(anio) is { } minimo
        ? Results.Ok(minimo)
        : Results.Problem($"No hay salario mínimo configurado para {anio}.", statusCode: StatusCodes.Status404NotFound));

api.MapPost("/indemnizaciones", (SolicitudIndemnizacion solicitud, CalculadoraIndemnizacion calculadora) =>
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
