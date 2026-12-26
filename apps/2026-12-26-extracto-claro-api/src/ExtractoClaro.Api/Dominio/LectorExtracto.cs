using System.Globalization;

namespace ExtractoClaro.Api.Dominio;

/// <summary>
/// Entiende el extracto sin que la persona configure nada: detecta separador, fila de encabezados,
/// columnas (un valor con signo, o débito y crédito) y formato de fecha.
/// </summary>
public static class LectorExtracto
{
    public const int MaximoFilas = 20_000;
    private const int FilasParaBuscarEncabezado = 20;

    private static readonly (char Caracter, string Nombre)[] Separadores =
        [(';', "punto y coma"), (',', "coma"), ('\t', "tabulación"), ('|', "barra vertical")];

    // El orden importa: ante un empate gana día/mes, que es como se escribe en Colombia.
    private static readonly string[] FormatosFecha =
        ["d/M/yyyy", "yyyy-M-d", "d-M-yyyy", "yyyy/M/d", "yyyyMMdd", "d/M/yy", "M/d/yyyy"];

    private static readonly string[] PalabrasDescripcion =
        ["DESCRIPCION", "CONCEPTO", "DETALLE", "COMERCIO", "TRANSACCION", "MOVIMIENTO"];

    private sealed record Columnas(int Fecha, int Descripcion, int Valor, int Debito, int Credito)
    {
        public bool Completas => Fecha >= 0 && Descripcion >= 0 && (Valor >= 0 || (Debito >= 0 && Credito >= 0));
    }

    public static ExtractoLeido Leer(string texto)
    {
        if (string.IsNullOrWhiteSpace(texto))
            throw new ExtractoInvalidoException("El archivo está vacío.");

        foreach (var (caracter, nombre) in Separadores)
        {
            // Primero solo el comienzo: unas comillas sueltas más abajo no deben impedir detectar el separador.
            if (!TieneEncabezado(texto, caracter)) continue;

            var filas = LectorCsv.Leer(texto, caracter);
            for (var i = 0; i < Math.Min(filas.Count, FilasParaBuscarEncabezado); i++)
            {
                var columnas = Ubicar(filas[i]);
                if (columnas.Completas) return Interpretar(filas[i], columnas, filas.Skip(i + 1).ToList(), nombre);
            }
        }

        throw new ExtractoInvalidoException(
            "No se encontraron los encabezados. El CSV debe tener una columna de fecha, una de descripción " +
            "(o concepto, detalle) y una de valor, o dos columnas de débito y crédito.");
    }

    private static bool TieneEncabezado(string texto, char separador) =>
        texto.Split('\n').Take(FilasParaBuscarEncabezado * 2)
            .Any(l => Ubicar(new FilaCsv(0, l.Split(separador).Select(c => c.Trim(' ', '"', '\r')).ToArray())).Completas);

    private static Columnas Ubicar(FilaCsv fila)
    {
        int fecha = -1, valor = -1, debito = -1, credito = -1;
        var libres = new List<(int Indice, string Nombre)>();
        for (var i = 0; i < fila.Celdas.Count; i++)
        {
            if (fila.Celdas[i].Length > 40) continue;
            var nombre = Texto.Normalizar(fila.Celdas[i]);
            bool Es(params string[] palabras) => palabras.Any(p => Texto.ContieneFrase(nombre, p));

            if (Es("SALDO")) continue;
            if (Es("FECHA")) { if (fecha < 0) fecha = i; }
            else if (Es("DEBITO", "DEBITOS", "CARGO", "CARGOS", "RETIRO", "RETIROS")) { if (debito < 0) debito = i; }
            else if (Es("CREDITO", "CREDITOS", "ABONO", "ABONOS", "DEPOSITO", "DEPOSITOS")) { if (credito < 0) credito = i; }
            else if (Es("VALOR", "MONTO", "IMPORTE")) { if (valor < 0) valor = i; }
            else libres.Add((i, nombre));
        }

        var descripcion = PalabrasDescripcion
            .SelectMany(p => libres.Where(l => Texto.ContieneFrase(l.Nombre, p)).Select(l => l.Indice))
            .DefaultIfEmpty(-1).First();
        return new Columnas(fecha, descripcion, valor, debito, credito);
    }

    private static ExtractoLeido Interpretar(FilaCsv encabezado, Columnas columnas, List<FilaCsv> filas, string separador)
    {
        if (filas.Count > MaximoFilas)
            throw new ExtractoInvalidoException($"El extracto tiene más de {MaximoFilas} filas. Divídelo por periodos.");

        var formatoFecha = ElegirFormatoFecha(filas.Select(f => f.Celda(columnas.Fecha)).ToList());
        var movimientos = new List<Movimiento>();
        var ignoradas = new List<FilaIgnorada>();

        foreach (var fila in filas)
        {
            var descripcion = fila.Celda(columnas.Descripcion);
            var valor = LeerValor(fila, columnas);
            var motivo =
                !IntentarFecha(fila.Celda(columnas.Fecha), formatoFecha, out var fecha) ? "La fecha no se pudo leer."
                : descripcion.Length == 0 ? "No tiene descripción."
                : valor is null ? "El valor no se pudo leer."
                : valor == 0 ? "El valor es cero."
                : null;

            if (motivo is null) movimientos.Add(new Movimiento(fila.Linea, fecha, descripcion, valor!.Value));
            else ignoradas.Add(new FilaIgnorada(fila.Linea, motivo));
        }

        if (movimientos.Count == 0)
            throw new ExtractoInvalidoException("Se encontraron los encabezados, pero ninguna fila con fecha, descripción y valor legibles.");

        return new ExtractoLeido(
            new FormatoDetectado(separador, formatoFecha, encabezado.Celdas), movimientos, ignoradas);
    }

    private static decimal? LeerValor(FilaCsv fila, Columnas columnas)
    {
        // Si hay débito y crédito se prefieren: dicen el signo sin ambigüedad.
        if (columnas is not { Debito: >= 0, Credito: >= 0 })
            return InterpreteMontos.Interpretar(fila.Celda(columnas.Valor));

        var textoDebito = fila.Celda(columnas.Debito);
        var textoCredito = fila.Celda(columnas.Credito);
        if (textoDebito.Length == 0 && textoCredito.Length == 0) return null;

        var debito = textoDebito.Length == 0 ? 0 : InterpreteMontos.Interpretar(textoDebito);
        var credito = textoCredito.Length == 0 ? 0 : InterpreteMontos.Interpretar(textoCredito);
        return debito is null || credito is null ? null : Math.Abs(credito.Value) - Math.Abs(debito.Value);
    }

    /// <summary>Se decide con todo el archivo: una sola fecha "03/04/2026" es ambigua, una columna entera casi nunca.</summary>
    private static string ElegirFormatoFecha(List<string> fechas) =>
        FormatosFecha.MaxBy(formato => fechas.Count(f => IntentarFecha(f, formato, out _)))!;

    private static bool IntentarFecha(string texto, string formato, out DateOnly fecha)
    {
        // Algunos bancos agregan la hora ("2026-10-05 14:32" o "2026-10-05T14:32"): solo interesa el día.
        var dia = texto.Split(' ', 'T')[0];
        return DateOnly.TryParseExact(dia, formato, CultureInfo.InvariantCulture, DateTimeStyles.None, out fecha);
    }
}
