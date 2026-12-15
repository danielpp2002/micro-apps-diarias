namespace LiquidacionPrestaciones.Api.Dominio;

/// <summary>Valores legales que cambian cada año (salario mínimo y auxilio de transporte).</summary>
public sealed record ParametrosAnuales(int Anio, decimal SalarioMinimo, decimal AuxilioTransporte, string Fuente);

/// <summary>
/// Tabla de parámetros por año. Se carga desde configuración para poder agregar un año nuevo
/// sin recompilar: basta con editar appsettings.json cuando salga el decreto.
/// </summary>
public sealed class TablaParametros
{
    private readonly IReadOnlyDictionary<int, ParametrosAnuales> _porAnio;

    public TablaParametros(IEnumerable<ParametrosAnuales> parametros)
    {
        _porAnio = parametros.ToDictionary(p => p.Anio);
    }

    public IEnumerable<int> AniosDisponibles => _porAnio.Keys.Order();

    public ParametrosAnuales? Buscar(int anio) => _porAnio.GetValueOrDefault(anio);

    public static TablaParametros DesdeConfiguracion(IConfiguration configuracion)
    {
        var lista = new List<ParametrosAnuales>();
        foreach (var seccion in configuracion.GetSection("ParametrosLegales").GetChildren())
        {
            if (!int.TryParse(seccion.Key, out var anio)) continue;
            lista.Add(new ParametrosAnuales(
                anio,
                seccion.GetValue<decimal>("SalarioMinimo"),
                seccion.GetValue<decimal>("AuxilioTransporte"),
                seccion.GetValue<string>("Fuente") ?? ""));
        }
        return new TablaParametros(lista);
    }
}
