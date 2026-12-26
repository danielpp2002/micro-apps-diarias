using System.Text;
using ExtractoClaro.Api.Dominio;

namespace ExtractoClaro.Tests;

public class LectorTests
{
    [Fact]
    public void Csv_respeta_comillas_separadores_y_saltos_dentro_de_la_celda()
    {
        var filas = LectorCsv.Leer("a;\"b;\"\"c\"\"\"\r\n\r\n\"uno\ndos\";d\r\ne;f", ';');

        Assert.Equal(["a", "b;\"c\""], filas[0].Celdas);
        Assert.Equal(["uno\ndos", "d"], filas[1].Celdas);
        Assert.Equal([1, 3, 5], filas.Select(f => f.Linea));
    }

    [Fact]
    public void Csv_con_comillas_sin_cerrar_dice_en_que_linea()
    {
        var error = Assert.Throws<ExtractoInvalidoException>(() => LectorCsv.Leer("a;b\n\"c;d\n", ';'));
        Assert.Contains("línea 2", error.Message);
    }

    [Theory]
    [InlineData(';', "punto y coma")]
    [InlineData(',', "coma")]
    [InlineData('\t', "tabulación")]
    [InlineData('|', "barra vertical")]
    public void Detecta_el_separador(char separador, string nombre)
    {
        var csv = "Fecha;Concepto;Monto\n05/10/2026;Tienda;-5000".Replace(';', separador);
        var extracto = LectorExtracto.Leer(csv);

        Assert.Equal(nombre, extracto.Formato.Separador);
        Assert.Equal(new Movimiento(2, new DateOnly(2026, 10, 5), "Tienda", -5000), Assert.Single(extracto.Movimientos));
    }

    [Fact]
    public void Salta_las_lineas_del_banco_antes_del_encabezado()
    {
        var extracto = LectorExtracto.Leer("Banco X\nCliente: Ana\n\nSaldo;Valor movimiento;Fecha;Movimiento\n1;-2.000;05/10/2026;Pan");
        var m = Assert.Single(extracto.Movimientos);
        Assert.Equal((5, "Pan", -2000m), (m.Linea, m.Descripcion, m.Valor));
    }

    [Theory]
    [InlineData("50.000;", -50000)]
    [InlineData("-50.000;0", -50000)]
    [InlineData(";80.000", 80000)]
    public void Combina_debito_y_credito_en_un_valor_con_signo(string valores, decimal esperado)
    {
        var extracto = LectorExtracto.Leer($"Fecha;Descripción;Valor Débito;Valor Crédito\n05/10/2026;X;{valores}");
        Assert.Equal(esperado, Assert.Single(extracto.Movimientos).Valor);
    }

    [Theory]
    [InlineData("2026-10-05")]
    [InlineData("2026/10/05")]
    [InlineData("05-10-2026")]
    [InlineData("5/10/2026")]
    [InlineData("5/10/26")]
    [InlineData("20261005")]
    [InlineData("2026-10-05 14:32")]
    [InlineData("2026-10-05T14:32:00")]
    public void Entiende_los_formatos_de_fecha(string fecha) =>
        Assert.Equal(new DateOnly(2026, 10, 5),
            LectorExtracto.Leer($"Fecha;Detalle;Valor\n{fecha};X;-1000").Movimientos[0].Fecha);

    [Fact]
    public void Usa_mes_dia_solo_si_encaja_mejor_en_todo_el_archivo()
    {
        var extracto = LectorExtracto.Leer("Fecha;Detalle;Valor\n10/05/2026;X;-1000\n10/25/2026;Y;-1000");
        Assert.Equal("M/d/yyyy", extracto.Formato.FormatoFecha);
        Assert.Equal(new DateOnly(2026, 10, 5), extracto.Movimientos[0].Fecha);
        Assert.Empty(extracto.FilasIgnoradas);
    }

    [Fact]
    public void Informa_cada_fila_que_no_pudo_leer()
    {
        var extracto = LectorExtracto.Leer(
            "Fecha;Detalle;Valor\n05/10/2026;Bien;-1000\nTotal;;-1000\n06/10/2026;;-1\n07/10/2026;X;abc\n08/10/2026;Y;0");
        Assert.Equal([3, 4, 5, 6], extracto.FilasIgnoradas.Select(f => f.Linea));
        Assert.Equal(4, extracto.FilasIgnoradas.Select(f => f.Motivo).Distinct().Count());
    }

    [Theory]
    [InlineData("", "vacío")]
    [InlineData("hola\nmundo", "encabezados")]
    [InlineData("Fecha;Valor\n05/10/2026;-1", "encabezados")]
    [InlineData("Fecha;Detalle;Valor\n", "ninguna fila")]
    public void Rechaza_lo_que_no_es_un_extracto(string csv, string fragmento) =>
        Assert.Contains(fragmento, Assert.Throws<ExtractoInvalidoException>(() => LectorExtracto.Leer(csv)).Message);

    [Fact]
    public void Rechaza_mas_filas_del_maximo()
    {
        var csv = "Fecha;Detalle;Valor\n" + string.Concat(Enumerable.Repeat("05/10/2026;X;-1\n", LectorExtracto.MaximoFilas + 1));
        Assert.Contains("20000", Assert.Throws<ExtractoInvalidoException>(() => LectorExtracto.Leer(csv)).Message);
    }

    [Fact]
    public void Decodifica_utf8_con_bom_y_latin1()
    {
        Assert.Equal("Descripción", Texto.Decodificar([.. Encoding.UTF8.GetPreamble(), .. Encoding.UTF8.GetBytes("Descripción")]));
        Assert.Equal("Descripción", Texto.Decodificar(Encoding.Latin1.GetBytes("Descripción")));
    }
}
