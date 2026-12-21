using System.Text.Json.Serialization;

namespace IndemnizacionDespido.Api.Dominio;

[JsonConverter(typeof(JsonStringEnumConverter<TipoContrato>))]
public enum TipoContrato
{
    /// <summary>Contrato a término indefinido.</summary>
    Indefinido,
    /// <summary>Contrato a término fijo (con fecha de terminación pactada).</summary>
    TerminoFijo,
    /// <summary>Contrato por duración de la obra o labor contratada.</summary>
    ObraLabor,
}

/// <param name="FechaFinPactada">
/// Término fijo: fecha en que vence el contrato. Obra o labor: fecha estimada en que termina la obra.
/// No se usa en contratos indefinidos.
/// </param>
/// <param name="ConJustaCausa">Si el despido fue con justa causa (art. 62 CST) no hay indemnización.</param>
public sealed record SolicitudIndemnizacion(
    TipoContrato TipoContrato,
    DateOnly FechaIngreso,
    DateOnly FechaTerminacion,
    decimal SalarioMensual,
    DateOnly? FechaFinPactada = null,
    bool ConJustaCausa = false);

/// <summary>Tiempo de servicio en año comercial (360 días, meses de 30).</summary>
public sealed record TiempoServicio(int DiasTotales, int Anios, int Meses, int Dias)
{
    public static TiempoServicio DesdeDias(int diasTotales) =>
        new(diasTotales, diasTotales / 360, diasTotales % 360 / 30, diasTotales % 30);

    public override string ToString() => $"{Anios} año(s), {Meses} mes(es) y {Dias} día(s)";
}

/// <summary>Una línea del cálculo, para que la persona vea de dónde sale cada día de salario.</summary>
public sealed record LineaCalculo(string Concepto, decimal DiasSalario, string Explicacion);

public sealed record ResultadoIndemnizacion(
    TipoContrato TipoContrato,
    int AnioParametros,
    decimal SalarioMinimo,
    decimal SalariosMinimosDevengados,
    TiempoServicio TiempoServicio,
    decimal SalarioDiario,
    decimal DiasIndemnizacion,
    decimal Valor,
    string Regla,
    IReadOnlyList<LineaCalculo> Lineas,
    IReadOnlyList<string> Notas);

/// <summary>Errores de validación agrupados por campo, como los espera ProblemDetails.</summary>
public sealed class ErrorValidacion(IDictionary<string, string[]> errores)
    : Exception("La solicitud tiene datos inválidos.")
{
    public IDictionary<string, string[]> Errores { get; } = errores;
}
