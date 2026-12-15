namespace LiquidacionPrestaciones.Api.Dominio;

/// <summary>
/// Conteo de días con año comercial de 360 días (meses de 30 días), como se liquidan
/// las prestaciones en Colombia. Ambos extremos se cuentan (inclusivo).
/// </summary>
public static class Dias360
{
    public static int Entre(DateOnly inicio, DateOnly fin)
    {
        if (fin < inicio) return 0;

        var diaInicio = Math.Min(inicio.Day, 30);
        // El último día de cualquier mes (28/29 de febrero o 31) cuenta como día 30.
        var diaFin = EsUltimoDiaDelMes(fin) ? 30 : Math.Min(fin.Day, 30);

        return (fin.Year - inicio.Year) * 360
             + (fin.Month - inicio.Month) * 30
             + (diaFin - diaInicio)
             + 1;
    }

    public static bool EsUltimoDiaDelMes(DateOnly fecha) =>
        fecha.Day == DateTime.DaysInMonth(fecha.Year, fecha.Month);
}
