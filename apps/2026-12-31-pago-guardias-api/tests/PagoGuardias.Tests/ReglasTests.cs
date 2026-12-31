using PagoGuardias.Api.Dominio;

namespace PagoGuardias.Tests;

public class ReglasTests
{
    [Fact]
    public void Calcula_los_festivos_de_2027() =>
        Assert.Equal(
            new[]
            {
                "01-01", "01-11", "03-22", "03-25", "03-26", "05-01", "05-10", "05-31", "06-07", "07-05",
                "07-20", "08-07", "08-16", "10-18", "11-01", "11-15", "12-08", "12-25",
            },
            Festivos.Del(2027).Order().Select(f => f.ToString("MM-dd")));

    private static Intervalo H(int inicio, int fin) => new(new DateTime(2026, 12, 28).AddHours(inicio), new DateTime(2026, 12, 28).AddHours(fin));

    [Fact]
    public void Une_los_tramos_que_se_tocan_o_se_contienen() =>
        Assert.Equal([H(0, 10), H(12, 14)], Intervalo.Unir([H(12, 14), H(5, 10), H(0, 5), H(1, 2), H(3, 3)]));

    [Fact]
    public void Resta_en_el_medio_en_los_bordes_y_por_completo() =>
        Assert.Equal([H(1, 3), H(4, 9), H(20, 22)],
            Intervalo.Restar([H(0, 10), H(12, 14), H(20, 22)], [H(0, 1), H(3, 4), H(9, 15)]));

    [Fact]
    public void Las_normas_deben_estar_completas_y_en_orden()
    {
        Assert.True(Datos.Normas.SonValidas());
        Assert.False(new Normas().SonValidas());
        Assert.False(new Normas
        {
            FinNocturno = new(6, 0), ExtraDiurna = 0.25m, ExtraNocturna = 0.75m,
            Vigencias = [.. Datos.Normas.Vigencias.AsEnumerable().Reverse()],
        }.SonValidas());
    }

    [Theory]
    [InlineData("=SUMA(A1)", "'=SUMA(A1)")]
    [InlineData("Peña; \"Ana\"", "\"Peña; \"\"Ana\"\"\"")]
    public void El_csv_protege_los_nombres(string nombre, string celda)
    {
        var liquidacion = new Liquidacion(null, null,
            [new(nombre, 1, 1.5m, 0, [new(TipoDia.Sabado, 1.5m, 4000, 6000)], [], 6000, 0, 6000, [])], 6000, []);
        Assert.Equal($"Persona;Concepto;Horas;Valor hora;Factor;Valor\r\n{celda};Disponibilidad sábado;1,5;4000;1;6000\r\n",
            ExportadorCsv.Exportar(liquidacion));
    }
}
