using LiquidacionPrestaciones.Api.Dominio;

namespace LiquidacionPrestaciones.Tests;

public class CalculadoraPrestacionesTests
{
    private const decimal Minimo2026 = 1_750_905m;

    private readonly CalculadoraPrestaciones _calculadora = new(new TablaParametros(
    [
        new ParametrosAnuales(2026, Minimo2026, 249_095m, "prueba"),
    ]));

    private static decimal Valor(ResultadoLiquidacion r, string concepto) =>
        r.Conceptos.Single(c => c.Concepto == concepto).Valor;

    [Fact]
    public void Salario_minimo_anio_completo_incluye_auxilio_de_transporte()
    {
        var r = _calculadora.Calcular(new(new DateOnly(2026, 1, 1), new DateOnly(2026, 12, 31), Minimo2026));

        Assert.True(r.IncluyeAuxilioTransporte);
        Assert.Equal(2_000_000m, r.BasePrestaciones);
        Assert.Equal(2_000_000m, Valor(r, "Cesantías"));
        Assert.Equal(240_000m, Valor(r, "Intereses sobre cesantías"));
        Assert.Equal(1_000_000m, Valor(r, "Prima de servicios")); // segundo semestre: 180 días
        Assert.Equal(875_453m, Valor(r, "Vacaciones pendientes")); // 15 días, redondeo hacia arriba en ,5
        Assert.Equal(4_115_453m, r.Total);
    }

    [Fact]
    public void Salario_mayor_a_dos_minimos_no_suma_auxilio_y_liquida_proporcional()
    {
        var r = _calculadora.Calcular(new(new DateOnly(2026, 3, 1), new DateOnly(2026, 6, 15), 4_000_000m));

        Assert.False(r.IncluyeAuxilioTransporte);
        Assert.Equal(105, r.DiasTrabajadosTotales);
        Assert.Equal(1_166_667m, Valor(r, "Cesantías"));
        Assert.Equal(40_833m, Valor(r, "Intereses sobre cesantías"));
        Assert.Equal(1_166_667m, Valor(r, "Prima de servicios"));
        Assert.Equal(583_333m, Valor(r, "Vacaciones pendientes"));
    }

    [Fact]
    public void Salario_exactamente_dos_minimos_si_tiene_auxilio()
    {
        var r = _calculadora.Calcular(new(new DateOnly(2026, 1, 1), new DateOnly(2026, 1, 30), 2 * Minimo2026));
        Assert.True(r.IncluyeAuxilioTransporte);
    }

    [Fact]
    public void Ingreso_de_anios_anteriores_solo_liquida_cesantias_del_anio_y_prima_del_semestre()
    {
        var r = _calculadora.Calcular(new(new DateOnly(2024, 8, 1), new DateOnly(2026, 9, 30), 3_000_000m,
            DiasVacacionesDisfrutadas: 15));

        var cesantias = r.Conceptos.Single(c => c.Concepto == "Cesantías");
        var prima = r.Conceptos.Single(c => c.Concepto == "Prima de servicios");
        Assert.Equal(new DateOnly(2026, 1, 1), cesantias.Desde);
        Assert.Equal(270, cesantias.Dias);
        Assert.Equal(new DateOnly(2026, 7, 1), prima.Desde);
        Assert.Equal(90, prima.Dias);
        // 780 días trabajados = 32,5 días de vacaciones causados - 15 disfrutados = 17,5 días
        Assert.Equal(1_750_000m, Valor(r, "Vacaciones pendientes"));
    }

    [Fact]
    public void Salario_integral_solo_liquida_vacaciones()
    {
        var r = _calculadora.Calcular(new(new DateOnly(2026, 1, 1), new DateOnly(2026, 12, 31), 30_000_000m,
            SalarioIntegral: true));

        var concepto = Assert.Single(r.Conceptos);
        Assert.Equal("Vacaciones pendientes", concepto.Concepto);
        Assert.Equal(15_000_000m, r.Total);
        Assert.False(r.IncluyeAuxilioTransporte);
    }

    [Fact]
    public void Vacaciones_disfrutadas_de_mas_dejan_saldo_en_cero_con_nota()
    {
        var r = _calculadora.Calcular(new(new DateOnly(2026, 1, 1), new DateOnly(2026, 3, 30), 2_000_000m,
            DiasVacacionesDisfrutadas: 10));

        Assert.Equal(0m, Valor(r, "Vacaciones pendientes"));
        Assert.Contains(r.Notas, n => n.Contains("superan"));
    }

    [Fact]
    public void Rechaza_salario_inferior_al_minimo()
    {
        var e = Assert.Throws<ErrorValidacion>(() =>
            _calculadora.Calcular(new(new DateOnly(2026, 1, 1), new DateOnly(2026, 2, 1), 1_000_000m)));
        Assert.Contains("SalarioMensual", e.Errores.Keys);
    }

    [Fact]
    public void Rechaza_salario_integral_menor_a_trece_minimos()
    {
        var e = Assert.Throws<ErrorValidacion>(() =>
            _calculadora.Calcular(new(new DateOnly(2026, 1, 1), new DateOnly(2026, 2, 1), 15_000_000m, SalarioIntegral: true)));
        Assert.Contains("13 SMMLV", e.Errores["SalarioMensual"][0]);
    }

    [Fact]
    public void Rechaza_fecha_de_corte_anterior_al_ingreso()
    {
        var e = Assert.Throws<ErrorValidacion>(() =>
            _calculadora.Calcular(new(new DateOnly(2026, 5, 1), new DateOnly(2026, 4, 1), 2_000_000m)));
        Assert.Contains("FechaCorte", e.Errores.Keys);
    }

    [Fact]
    public void Rechaza_anio_sin_parametros_configurados()
    {
        var e = Assert.Throws<ErrorValidacion>(() =>
            _calculadora.Calcular(new(new DateOnly(2030, 1, 1), new DateOnly(2030, 2, 1), 2_000_000m)));
        Assert.Contains("2030", e.Errores["FechaCorte"][0]);
    }

    [Fact]
    public void Rechaza_dias_de_vacaciones_negativos()
    {
        var e = Assert.Throws<ErrorValidacion>(() =>
            _calculadora.Calcular(new(new DateOnly(2026, 1, 1), new DateOnly(2026, 2, 1), 2_000_000m,
                DiasVacacionesDisfrutadas: -1)));
        Assert.Contains("DiasVacacionesDisfrutadas", e.Errores.Keys);
    }
}
