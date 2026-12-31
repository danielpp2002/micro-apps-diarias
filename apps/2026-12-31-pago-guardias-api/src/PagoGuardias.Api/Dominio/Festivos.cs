using System.Collections.Concurrent;

namespace PagoGuardias.Api.Dominio;

/// <summary>Festivos de Colombia calculados: fijos, trasladados al lunes (Ley 51 de 1983) y los que dependen de la Pascua.</summary>
public static class Festivos
{
    private static readonly (int Mes, int Dia)[] Fijos = [(1, 1), (5, 1), (7, 20), (8, 7), (12, 8), (12, 25)];
    private static readonly (int Mes, int Dia)[] Trasladables = [(1, 6), (3, 19), (6, 29), (8, 15), (10, 12), (11, 1), (11, 11)];
    private static readonly ConcurrentDictionary<int, HashSet<DateOnly>> PorAnio = new();

    public static bool Es(DateOnly fecha) => Del(fecha.Year).Contains(fecha);

    public static IReadOnlySet<DateOnly> Del(int anio) => PorAnio.GetOrAdd(anio, Calcular);

    private static HashSet<DateOnly> Calcular(int anio)
    {
        var pascua = DomingoDePascua(anio);
        return
        [
            .. Fijos.Select(f => new DateOnly(anio, f.Mes, f.Dia)),
            .. Trasladables.Select(f => AlLunes(new DateOnly(anio, f.Mes, f.Dia))),
            pascua.AddDays(-3), pascua.AddDays(-2),
            AlLunes(pascua.AddDays(39)), AlLunes(pascua.AddDays(60)), AlLunes(pascua.AddDays(68)),
        ];
    }

    private static DateOnly AlLunes(DateOnly fecha) => fecha.AddDays(((int)DayOfWeek.Monday - (int)fecha.DayOfWeek + 7) % 7);

    // Algoritmo de Meeus/Jones/Butcher.
    private static DateOnly DomingoDePascua(int anio)
    {
        int a = anio % 19, b = anio / 100, c = anio % 100;
        var h = (19 * a + b - b / 4 - (b - (b + 8) / 25 + 1) / 3 + 15) % 30;
        var l = (32 + 2 * (b % 4) + 2 * (c / 4) - h - c % 4) % 7;
        var m = (a + 11 * h + 22 * l) / 451;
        var n = h + l - 7 * m + 114;
        return new DateOnly(anio, n / 31, n % 31 + 1);
    }
}
