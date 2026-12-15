namespace LiquidacionPrestaciones.Api.Dominio;

public sealed record SolicitudLiquidacion(
    DateOnly FechaIngreso,
    DateOnly FechaCorte,
    decimal SalarioMensual,
    bool SalarioIntegral = false,
    decimal DiasVacacionesDisfrutadas = 0);

public sealed record ConceptoLiquidado(
    string Concepto,
    DateOnly Desde,
    DateOnly Hasta,
    int Dias,
    decimal Base,
    decimal Valor,
    string Formula);

public sealed record ResultadoLiquidacion(
    int AnioParametros,
    decimal SalarioMinimo,
    bool IncluyeAuxilioTransporte,
    decimal BasePrestaciones,
    int DiasTrabajadosTotales,
    IReadOnlyList<ConceptoLiquidado> Conceptos,
    decimal Total,
    IReadOnlyList<string> Notas);

public sealed class ErrorValidacion(IDictionary<string, string[]> errores) : Exception("La solicitud no es válida")
{
    public IDictionary<string, string[]> Errores { get; } = errores;
}
