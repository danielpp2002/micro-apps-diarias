using System.Globalization;
using System.Text;

namespace ExtractoClaro.Api.Dominio;

public static class Texto
{
    /// <summary>Mayúsculas, sin tildes y con todo lo que no sea letra o dígito convertido en un solo espacio.</summary>
    public static string Normalizar(string texto)
    {
        var salida = new StringBuilder(texto.Length);
        foreach (var c in texto.Normalize(NormalizationForm.FormD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) == UnicodeCategory.NonSpacingMark) continue;
            if (char.IsLetterOrDigit(c)) salida.Append(char.ToUpperInvariant(c));
            else if (salida.Length > 0 && salida[^1] != ' ') salida.Append(' ');
        }
        return salida.ToString().TrimEnd();
    }

    /// <summary>Busca una frase ya normalizada respetando palabras completas: "D1" no aparece en "ID123".</summary>
    public static bool ContieneFrase(string normalizado, string frase) =>
        frase.Length > 0 && $" {normalizado} ".Contains($" {frase} ", StringComparison.Ordinal);

    /// <summary>
    /// Nombre estable del comercio: quita referencias y números de autorización (palabras con tres o más
    /// dígitos) para que dos cobros del mismo comercio se puedan comparar.
    /// </summary>
    public static string Comercio(string descripcion)
    {
        var normalizado = Normalizar(descripcion);
        var limpio = string.Join(' ', normalizado.Split(' ').Where(p => p.Count(char.IsDigit) < 3));
        return limpio.Length > 0 ? limpio : normalizado;
    }

    /// <summary>Los bancos exportan en UTF-8 o en Latin-1; si los bytes no son UTF-8 válido, se leen como Latin-1.</summary>
    public static string Decodificar(byte[] bytes)
    {
        try
        {
            var utf8Estricto = new UTF8Encoding(encoderShouldEmitUTF8Identifier: false, throwOnInvalidBytes: true);
            return utf8Estricto.GetString(bytes).TrimStart('\uFEFF');
        }
        catch (DecoderFallbackException)
        {
            return Encoding.Latin1.GetString(bytes);
        }
    }
}
