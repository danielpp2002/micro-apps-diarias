using System.Globalization;
using System.Text.RegularExpressions;

namespace ExtractoClaro.Api.Dominio;

/// <summary>Convierte a decimal los formatos de dinero que aparecen en extractos: 1.234.567,89, 1,234,567.89, (45.000), 45000-.</summary>
public static partial class InterpreteMontos
{
    [GeneratedRegex(@"^\d{1,3}(\.\d{3})+$|^\d{1,3}(,\d{3})+$")]
    private static partial Regex SoloMiles();

    [GeneratedRegex(@"^(\d{1,3}(\.\d{3})+|\d+),\d+$")]
    private static partial Regex ComaDecimal();

    [GeneratedRegex(@"^(\d{1,3}(,\d{3})+|\d+)\.\d+$")]
    private static partial Regex PuntoDecimal();

    public static decimal? Interpretar(string texto)
    {
        var limpio = texto.Replace("COP", "", StringComparison.OrdinalIgnoreCase)
            .Replace("$", "").Replace("\u2212", "-");
        limpio = string.Concat(limpio.Where(c => !char.IsWhiteSpace(c)));

        var negativo = false;
        if (limpio.StartsWith('(') && limpio.EndsWith(')')) (limpio, negativo) = (limpio[1..^1], true);
        else if (limpio.StartsWith('-')) (limpio, negativo) = (limpio[1..], true);
        else if (limpio.EndsWith('-')) (limpio, negativo) = (limpio[..^1], true);
        else if (limpio.StartsWith('+')) limpio = limpio[1..];

        // "45.000" es ambiguo; en pesos colombianos significa cuarenta y cinco mil. "0.500" sí es decimal.
        var esMiles = SoloMiles().IsMatch(limpio) && !limpio.StartsWith('0');
        if (esMiles) limpio = limpio.Replace(".", "").Replace(",", "");
        else if (ComaDecimal().IsMatch(limpio)) limpio = limpio.Replace(".", "").Replace(',', '.');
        else if (PuntoDecimal().IsMatch(limpio)) limpio = limpio.Replace(",", "");

        if (!decimal.TryParse(limpio, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out var valor))
            return null;
        // Tope defensivo: evita desbordar las sumas con un número de referencia leído como dinero.
        if (valor > 1_000_000_000_000m) return null;
        return negativo ? -valor : valor;
    }
}
