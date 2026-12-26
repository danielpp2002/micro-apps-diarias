using System.Text;

namespace ExtractoClaro.Api.Dominio;

public record FilaCsv(int Linea, IReadOnlyList<string> Celdas)
{
    public string Celda(int indice) => indice >= 0 && indice < Celdas.Count ? Celdas[indice] : "";
}

/// <summary>Lector CSV mínimo (RFC 4180): comillas, comillas dobles escapadas y saltos de línea dentro de una celda.</summary>
public static class LectorCsv
{
    public static List<FilaCsv> Leer(string texto, char separador)
    {
        var filas = new List<FilaCsv>();
        var celdas = new List<string>();
        var celda = new StringBuilder();
        var entreComillas = false;
        var linea = 1;
        var lineaInicial = 1;

        void CerrarFila()
        {
            celdas.Add(celda.ToString().Trim());
            celda.Clear();
            if (celdas.Any(c => c.Length > 0)) filas.Add(new FilaCsv(lineaInicial, celdas.ToArray()));
            celdas.Clear();
        }

        for (var i = 0; i < texto.Length; i++)
        {
            var c = texto[i];
            var siguiente = i + 1 < texto.Length ? texto[i + 1] : '\0';
            var finDeLinea = c == '\n' || (c == '\r' && siguiente != '\n');
            if (finDeLinea) linea++;

            if (entreComillas)
            {
                if (c != '"') celda.Append(c);
                else if (siguiente == '"') { celda.Append('"'); i++; }
                else entreComillas = false;
            }
            else if (c == '"' && string.IsNullOrWhiteSpace(celda.ToString())) { celda.Clear(); entreComillas = true; }
            else if (c == separador) { celdas.Add(celda.ToString().Trim()); celda.Clear(); }
            else if (finDeLinea) { CerrarFila(); lineaInicial = linea; }
            else if (c != '\r') celda.Append(c);
        }

        if (entreComillas)
            throw new ExtractoInvalidoException($"Hay unas comillas sin cerrar en la fila que empieza en la línea {lineaInicial}.");
        CerrarFila();
        return filas;
    }
}
