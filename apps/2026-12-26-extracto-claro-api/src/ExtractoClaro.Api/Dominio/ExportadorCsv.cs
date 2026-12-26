using System.Globalization;
using System.Text;

namespace ExtractoClaro.Api.Dominio;

public static class ExportadorCsv
{
    public static string Exportar(IEnumerable<MovimientoCategorizado> movimientos)
    {
        var csv = new StringBuilder("Fecha;Descripción;Valor;Categoría;Tipo\r\n");
        foreach (var m in movimientos)
        {
            var valor = m.Valor.ToString("0.##", CultureInfo.InvariantCulture).Replace('.', ',');
            csv.Append($"{m.Fecha:yyyy-MM-dd};{Celda(m.Descripcion)};{valor};{Celda(m.Categoria)};{m.Tipo}\r\n");
        }
        return csv.ToString();
    }

    /// <summary>
    /// Escapa la celda y neutraliza fórmulas: un comercio llamado "=HYPERLINK(...)" no debe ejecutarse al abrir en Excel.
    /// </summary>
    private static string Celda(string texto)
    {
        if (texto.Length > 0 && "=+-@\t\r".Contains(texto[0])) texto = "'" + texto;
        return texto.IndexOfAny([';', '"', '\n', '\r']) < 0 ? texto : $"\"{texto.Replace("\"", "\"\"")}\"";
    }
}
