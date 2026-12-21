namespace IndemnizacionDespido.Api.Dominio;

public sealed record SalarioMinimoAnual(int Anio, decimal Valor, string Fuente);

/// <summary>
/// Salario mínimo por año, cargado desde configuración: cuando salga el decreto de un año
/// nuevo basta con agregar una entrada en appsettings.json, sin recompilar.
/// </summary>
public sealed class TablaSalarioMinimo
{
    private readonly IReadOnlyDictionary<int, SalarioMinimoAnual> _porAnio;

    public TablaSalarioMinimo(IEnumerable<SalarioMinimoAnual> valores)
    {
        _porAnio = valores.ToDictionary(v => v.Anio);
    }

    public IEnumerable<SalarioMinimoAnual> Todos => _porAnio.Values.OrderBy(v => v.Anio);

    public SalarioMinimoAnual? Buscar(int anio) => _porAnio.GetValueOrDefault(anio);

    public static TablaSalarioMinimo DesdeConfiguracion(IConfiguration configuracion)
    {
        var lista = new List<SalarioMinimoAnual>();
        foreach (var seccion in configuracion.GetSection("SalarioMinimo").GetChildren())
        {
            if (!int.TryParse(seccion.Key, out var anio)) continue;
            lista.Add(new SalarioMinimoAnual(
                anio,
                seccion.GetValue<decimal>("Valor"),
                seccion.GetValue<string>("Fuente") ?? ""));
        }
        return new TablaSalarioMinimo(lista);
    }
}
