using System.Globalization;
using System.Text;

namespace PagoGuardias.Api.Dominio;

/// <summary>Una fila por concepto, para pasarla a nómina. Punto y coma y coma decimal, como lo abre Excel en Colombia.</summary>
public static class ExportadorCsv
{
    private static readonly CultureInfo Numeros = new("") { NumberFormat = { NumberDecimalSeparator = "," } };

    public static string Exportar(Liquidacion liquidacion)
    {
        var csv = new StringBuilder("Persona;Concepto;Horas;Valor hora;Factor;Valor\r\n");
        foreach (var p in liquidacion.Personas)
        {
            foreach (var d in p.Disponibilidad) Fila(csv, p.Persona, $"Disponibilidad {Nombre(d.Dia)}", d.Horas, d.ValorHora, 1, d.Valor);
            foreach (var e in p.Extras) Fila(csv, p.Persona, e.Concepto, e.Horas, e.HoraOrdinaria, e.Factor, e.Valor);
        }
        return csv.ToString();
    }

    private static string Nombre(TipoDia dia) => dia switch
    {
        TipoDia.Habil => "día hábil",
        TipoDia.Sabado => "sábado",
        _ => "domingo o festivo",
    };

    private static void Fila(StringBuilder csv, string persona, string concepto, params decimal[] numeros) =>
        csv.Append(Celda(persona)).Append(';').Append(concepto).Append(';')
            .AppendJoin(';', numeros.Select(n => n.ToString("0.##", Numeros))).Append("\r\n");

    /// <summary>El nombre viene de un archivo ajeno: el apóstrofo evita que Excel lo ejecute como fórmula.</summary>
    private static string Celda(string texto)
    {
        if (texto[0] is '=' or '+' or '-' or '@') texto = "'" + texto;
        return texto.IndexOfAny([';', '"', '\n', '\r']) < 0 ? texto : $"\"{texto.Replace("\"", "\"\"")}\"";
    }
}
