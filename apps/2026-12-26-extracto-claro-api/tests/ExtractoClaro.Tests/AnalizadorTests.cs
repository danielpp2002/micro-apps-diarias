using ExtractoClaro.Api.Dominio;

namespace ExtractoClaro.Tests;

public class AnalizadorTests
{
    private static readonly OpcionesCategorias Opciones = new()
    {
        Reglas =
        [
            new() { Categoria = "Movimientos propios", Palabras = ["traslado a bolsillo"] },
            new() { Categoria = "Costos bancarios", Palabras = ["4x1000", "cuota de manejo"] },
            new() { Categoria = "Transporte", Palabras = ["uber"] },
            new() { Categoria = "Restaurantes", Palabras = ["uber eats", "café"] },
            new() { Categoria = "Mercado", Palabras = ["d1"] },
        ]
    };

    private static AnalisisExtracto Analizar(string filas, decimal umbral = 20_000, params string[] reglas) =>
        new AnalizadorExtracto(Opciones).Analizar(
            "Fecha;Detalle;Valor\n" + filas, Categorizador.LeerReglasPropias(reglas), umbral);

    [Theory]
    [InlineData("UBER *TRIP", "Transporte")]
    [InlineData("UBER*EATS BOGOTA", "Restaurantes")]
    [InlineData("Cafe Central", "Restaurantes")]
    [InlineData("COMPRA D1 SUBA", "Mercado")]
    [InlineData("PAGO ID123", "Sin categoría")]
    [InlineData("HUBERTO LTDA", "Sin categoría")]
    public void Categoriza_por_palabra_completa_y_frase_mas_larga(string descripcion, string categoria) =>
        Assert.Equal(categoria, Analizar($"05/10/2026;{descripcion};-1000").Movimientos[0].Categoria);

    [Fact]
    public void Las_reglas_propias_ganan_aunque_sean_mas_cortas() =>
        Assert.Equal("Antojos", Analizar("05/10/2026;UBER EATS;-1000", reglas: "eats = Antojos").Movimientos[0].Categoria);

    [Theory]
    [InlineData("sin igual")]
    [InlineData("=Mercado")]
    [InlineData("tienda=")]
    [InlineData("***=Mercado")]
    public void Rechaza_reglas_propias_mal_escritas(string regla) =>
        Assert.Throws<ExtractoInvalidoException>(() => Categorizador.LeerReglasPropias([regla]));

    [Fact]
    public void Los_movimientos_propios_no_son_gasto_ni_ingreso()
    {
        var a = Analizar("01/10/2026;NOMINA;1.000.000\n02/10/2026;TRASLADO A BOLSILLO;-300.000\n03/10/2026;D1;-100.000");
        Assert.Equal((1_000_000m, 100_000m, 900_000m, -300_000m), (a.Ingresos, a.Gastos, a.Neto, a.MovimientosPropios));
        Assert.Equal("Mercado", Assert.Single(a.Categorias).Categoria);
    }

    [Fact]
    public void Una_devolucion_resta_del_gasto_de_su_categoria()
    {
        var a = Analizar("01/10/2026;D1;-100.000\n02/10/2026;DEVOLUCION D1;40.000\n03/10/2026;UBER;-60.000");
        Assert.Equal((0m, 120_000m), (a.Ingresos, a.Gastos));
        Assert.Equal([60_000m, 60_000m], a.Categorias.Select(c => c.Total));
        Assert.Equal([50m, 50m], a.Categorias.Select(c => c.Porcentaje));
    }

    [Fact]
    public void Una_categoria_con_saldo_a_favor_no_distorsiona_los_porcentajes()
    {
        var a = Analizar("01/10/2026;DEVOLUCION D1;40.000\n03/10/2026;UBER;-60.000");
        Assert.Equal([("Transporte", 100m), ("Mercado", 0m)], a.Categorias.Select(c => (c.Categoria, c.Porcentaje)));
        Assert.Equal(20_000, a.Gastos);
    }

    [Fact]
    public void Resume_por_mes_en_orden_aunque_el_extracto_venga_al_reves()
    {
        var a = Analizar("05/01/2027;D1;-10.000\n20/12/2026;D1;-30.000\n01/12/2026;NOMINA;50.000");
        Assert.Equal([new("2026-12", 50_000, 30_000, 20_000), new("2027-01", 0, 10_000, -10_000)], a.Meses);
        Assert.Equal((new DateOnly(2026, 12, 1), new DateOnly(2027, 1, 5)), (a.Desde, a.Hasta));
    }

    [Fact]
    public void Separa_el_4x1000_de_las_comisiones()
    {
        var a = Analizar("30/10/2026;IMPUESTO 4X1000;-4.000,50\n30/10/2026;CUOTA DE MANEJO;-13.900");
        Assert.Equal(new CostosBancarios(17_900.50m, 4_000.50m, 13_900), a.CostosBancarios);
    }

    [Fact]
    public void Encuentra_un_cobro_mensual_y_su_aumento_aunque_cambie_la_referencia()
    {
        var a = Analizar("31/08/2026;NETFLIX.COM 111;-20.000\n30/09/2026;NETFLIX.COM 222;-20.000\n30/10/2026;NETFLIX.COM 333;-25.000");
        var cobro = Assert.Single(a.CobrosRecurrentes);
        Assert.Equal(("NETFLIX COM", 3, 25_000m, 300_000m, 25m),
            (cobro.Comercio, cobro.Cobros, cobro.UltimoValor, cobro.CostoAnualEstimado, cobro.VariacionPorcentual));
    }

    [Theory]
    [InlineData("01/09/2026;X;-20.000\n01/10/2026;X;-20.000")] // solo dos cobros
    [InlineData("01/09/2026;X;-20.000\n08/09/2026;X;-20.000\n15/09/2026;X;-20.000")] // semanal
    [InlineData("01/09/2026;X;-20.000\n01/10/2026;X;-90.000\n01/11/2026;X;-20.000")] // valores muy distintos
    [InlineData("01/09/2026;X;20.000\n01/10/2026;X;20.000\n01/11/2026;X;20.000")] // ingresos
    public void No_llama_recurrente_a_lo_que_no_es_mensual_y_estable(string filas) =>
        Assert.Empty(Analizar(filas).CobrosRecurrentes);

    [Theory]
    [InlineData("05/10/2026", "05/10/2026", 1)]
    [InlineData("31/10/2026", "01/11/2026", 1)]
    [InlineData("05/10/2026", "07/10/2026", 0)]
    public void Marca_duplicados_en_el_mismo_dia_o_el_siguiente(string primera, string segunda, int esperados) =>
        Assert.Equal(esperados, Analizar($"{primera};D1 REF 9001;-50.000\n{segunda};D1 REF 9002;-50.000").PosiblesDuplicados.Count);

    [Fact]
    public void Agrupa_tres_cobros_seguidos_y_separa_otra_racha()
    {
        var a = Analizar(string.Join('\n', new[] { "01", "02", "03", "10", "10" }.Select(d => $"{d}/10/2026;D1;-50.000")));
        Assert.Equal([[2, 3, 4], [5, 6]], a.PosiblesDuplicados.Select(d => d.Lineas));
    }

    [Theory]
    [InlineData("D1", "-9.999")] // pasajes y compras mínimas se repiten todo el tiempo
    [InlineData("CUOTA DE MANEJO", "-50.000")]
    [InlineData("NOMINA", "50.000")]
    public void No_marca_duplicados_pequenos_del_banco_ni_ingresos(string detalle, string valor) =>
        Assert.Empty(Analizar($"05/10/2026;{detalle};{valor}\n05/10/2026;{detalle};{valor}").PosiblesDuplicados);

    [Fact]
    public void Suma_gastos_hormiga_incluyendo_el_umbral_exacto()
    {
        var a = Analizar("01/10/2026;CAFE;-5.000\n02/10/2026;CAFE;-5.001\n03/10/2026;UBER;-4.000\n03/10/2026;4X1000;-100", umbral: 5_000);
        Assert.Equal((2, 9_000m), (a.GastosHormiga.Compras, a.GastosHormiga.Total));
        Assert.Equal("CAFE", a.GastosHormiga.Comercios[0].Comercio);
    }

    [Fact]
    public void Avisa_si_el_extracto_no_trae_signo() =>
        Assert.Contains(Analizar("01/10/2026;D1;5.000").Avisos, a => a.Contains("positivos"));

    [Fact]
    public void La_exportacion_neutraliza_formulas_y_escapa_celdas()
    {
        var a = Analizar("01/10/2026;=1+1;-1.500,5\n02/10/2026;\"A;\"\"B\"\"\";-2");
        var lineas = ExportadorCsv.Exportar(a.Movimientos).Split("\r\n");
        Assert.Equal("2026-10-01;'=1+1;-1500,5;Sin categoría;Gasto", lineas[1]);
        Assert.Equal("2026-10-02;\"A;\"\"B\"\"\";-2;Sin categoría;Gasto", lineas[2]);
    }
}
