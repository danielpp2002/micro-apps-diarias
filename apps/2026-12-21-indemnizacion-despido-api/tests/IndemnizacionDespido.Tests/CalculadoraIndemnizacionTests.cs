using IndemnizacionDespido.Api.Dominio;

namespace IndemnizacionDespido.Tests;

public class CalculadoraIndemnizacionTests
{
    private static readonly CalculadoraIndemnizacion Calculadora = new(new TablaSalarioMinimo(
    [
        new(2025, 1_423_500m, "Decreto 1572 de 2024"),
        new(2026, 1_750_905m, "Decreto 0159 de 2026"),
    ]));

    private static SolicitudIndemnizacion Indefinido(string ingreso, string terminacion, decimal salario) =>
        new(TipoContrato.Indefinido, DateOnly.Parse(ingreso), DateOnly.Parse(terminacion), salario);

    [Fact]
    public void Indefinido_menos_de_un_anio_paga_30_dias()
    {
        var r = Calculadora.Calcular(Indefinido("2026-07-01", "2026-12-31", 3_000_000m));

        Assert.Equal(30m, r.DiasIndemnizacion);
        Assert.Equal(3_000_000m, r.Valor);
        Assert.Single(r.Lineas);
    }

    [Fact]
    public void Indefinido_un_anio_exacto_paga_solo_los_30_dias_basicos()
    {
        var r = Calculadora.Calcular(Indefinido("2025-01-01", "2025-12-31", 2_000_000m));

        Assert.Equal(360, r.TiempoServicio.DiasTotales);
        Assert.Equal(30m, r.DiasIndemnizacion);
        Assert.Equal(2_000_000m, r.Valor);
    }

    [Fact]
    public void Indefinido_tres_anios_suma_20_dias_por_cada_anio_adicional()
    {
        var r = Calculadora.Calcular(Indefinido("2023-01-01", "2025-12-31", 3_000_000m));

        Assert.Equal(70m, r.DiasIndemnizacion);
        Assert.Equal(7_000_000m, r.Valor);
        Assert.Equal(2, r.Lineas.Count);
        Assert.Equal(40m, r.Lineas[1].DiasSalario);
    }

    [Fact]
    public void Indefinido_fraccion_de_anio_se_paga_proporcional()
    {
        // 2 años y 6 meses: 30 + 20 × 540 / 360 = 60 días.
        var r = Calculadora.Calcular(Indefinido("2023-07-01", "2025-12-31", 1_500_000m));

        Assert.Equal(new TiempoServicio(900, 2, 6, 0), r.TiempoServicio);
        Assert.Equal(60m, r.DiasIndemnizacion);
        Assert.Equal(3_000_000m, r.Valor);
    }

    [Fact]
    public void Indefinido_fraccion_no_exacta_redondea_al_peso()
    {
        // 1 año y 100 días: 30 + 20 × 100 / 360 = 35,555... días; 2.000.000 / 30 × 35,555... = 2.370.370,37
        var r = Calculadora.Calcular(Indefinido("2025-01-01", "2026-04-10", 2_000_000m));

        Assert.Equal(460, r.TiempoServicio.DiasTotales);
        Assert.Equal(35.56m, r.DiasIndemnizacion);
        Assert.Equal(2_370_370m, r.Valor);
    }

    [Fact]
    public void Indefinido_con_10_SMMLV_o_mas_usa_20_y_15_dias()
    {
        var r = Calculadora.Calcular(Indefinido("2024-01-01", "2026-12-31", 20_000_000m));

        Assert.Equal(50m, r.DiasIndemnizacion);
        Assert.Equal(33_333_333m, r.Valor);
        Assert.Contains("igual o superior a 10 SMMLV", r.Regla);
    }

    [Fact]
    public void Indefinido_justo_en_10_SMMLV_aplica_la_tabla_alta()
    {
        var r = Calculadora.Calcular(Indefinido("2026-01-01", "2026-06-30", 17_509_050m));

        Assert.Equal(20m, r.DiasIndemnizacion);
        Assert.Equal(10m, r.SalariosMinimosDevengados);
    }

    [Fact]
    public void Indefinido_un_peso_por_debajo_de_10_SMMLV_aplica_la_tabla_baja()
    {
        var r = Calculadora.Calcular(Indefinido("2026-01-01", "2026-06-30", 17_509_049m));
        Assert.Equal(30m, r.DiasIndemnizacion);
    }

    [Fact]
    public void Indefinido_con_10_anios_antes_de_la_ley_789_avisa_regimen_de_transicion()
    {
        var r = Calculadora.Calcular(Indefinido("1990-03-01", "2026-03-31", 5_000_000m));
        Assert.Contains(r.Notas, n => n.Contains("régimen de transición"));
    }

    [Fact]
    public void Indefinido_reciente_no_menciona_transicion()
    {
        var r = Calculadora.Calcular(Indefinido("2010-03-01", "2026-03-31", 5_000_000m));
        Assert.DoesNotContain(r.Notas, n => n.Contains("régimen de transición"));
    }

    [Fact]
    public void Termino_fijo_paga_los_salarios_del_tiempo_que_faltaba()
    {
        var r = Calculadora.Calcular(new SolicitudIndemnizacion(
            TipoContrato.TerminoFijo, new(2026, 1, 1), new(2026, 9, 30), 3_000_000m, FechaFinPactada: new(2026, 12, 31)));

        Assert.Equal(90m, r.DiasIndemnizacion);
        Assert.Equal(9_000_000m, r.Valor);
        Assert.Equal(100_000m, r.SalarioDiario);
    }

    [Fact]
    public void Termino_fijo_que_faltaba_un_dia_paga_un_dia()
    {
        var r = Calculadora.Calcular(new SolicitudIndemnizacion(
            TipoContrato.TerminoFijo, new(2026, 1, 1), new(2026, 6, 29), 3_000_000m, FechaFinPactada: new(2026, 6, 30)));

        Assert.Equal(1m, r.DiasIndemnizacion);
        Assert.Equal(100_000m, r.Valor);
    }

    [Fact]
    public void Obra_labor_paga_el_tiempo_faltante()
    {
        var r = Calculadora.Calcular(new SolicitudIndemnizacion(
            TipoContrato.ObraLabor, new(2026, 2, 1), new(2026, 5, 31), 2_400_000m, FechaFinPactada: new(2026, 7, 30)));

        Assert.Equal(60m, r.DiasIndemnizacion);
        Assert.Equal(4_800_000m, r.Valor);
    }

    [Fact]
    public void Obra_labor_con_poco_tiempo_faltante_aplica_minimo_de_15_dias()
    {
        var r = Calculadora.Calcular(new SolicitudIndemnizacion(
            TipoContrato.ObraLabor, new(2026, 2, 1), new(2026, 5, 25), 2_400_000m, FechaFinPactada: new(2026, 5, 30)));

        Assert.Equal(15m, r.DiasIndemnizacion);
        Assert.Equal(1_200_000m, r.Valor);
        Assert.Contains(r.Notas, n => n.Contains("mínimo legal de 15 días"));
    }

    [Fact]
    public void Obra_labor_terminada_en_la_fecha_estimada_igual_paga_el_minimo()
    {
        var r = Calculadora.Calcular(new SolicitudIndemnizacion(
            TipoContrato.ObraLabor, new(2026, 2, 1), new(2026, 5, 30), 2_400_000m, FechaFinPactada: new(2026, 5, 30)));

        Assert.Equal(15m, r.DiasIndemnizacion);
    }

    [Fact]
    public void Con_justa_causa_no_hay_indemnizacion()
    {
        var r = Calculadora.Calcular(Indefinido("2020-01-01", "2026-03-31", 4_000_000m) with { ConJustaCausa = true });

        Assert.Equal(0m, r.Valor);
        Assert.Empty(r.Lineas);
        Assert.Contains(r.Notas, n => n.Contains("art. 62"));
    }

    [Fact]
    public void Usa_el_salario_minimo_del_anio_de_terminacion()
    {
        var r = Calculadora.Calcular(Indefinido("2024-01-01", "2025-06-30", 1_423_500m));

        Assert.Equal(2025, r.AnioParametros);
        Assert.Equal(1m, r.SalariosMinimosDevengados);
    }

    [Theory]
    [InlineData("2026-06-01", "2026-01-01", 2_000_000, "FechaTerminacion")]
    [InlineData("2026-01-01", "2026-06-01", 1_000_000, "SalarioMensual")]
    [InlineData("2029-01-01", "2030-06-01", 9_000_000, "FechaTerminacion")]
    public void Valida_fechas_salario_y_anio(string ingreso, string terminacion, decimal salario, string campo)
    {
        var e = Assert.Throws<ErrorValidacion>(() => Calculadora.Calcular(Indefinido(ingreso, terminacion, salario)));
        Assert.True(e.Errores.ContainsKey(campo));
    }

    [Theory]
    [InlineData(TipoContrato.TerminoFijo)]
    [InlineData(TipoContrato.ObraLabor)]
    public void Fijo_y_obra_exigen_fecha_fin(TipoContrato tipo)
    {
        var e = Assert.Throws<ErrorValidacion>(() => Calculadora.Calcular(
            new SolicitudIndemnizacion(tipo, new(2026, 1, 1), new(2026, 6, 30), 2_000_000m)));
        Assert.True(e.Errores.ContainsKey("FechaFinPactada"));
    }

    [Fact]
    public void Termino_fijo_vencido_no_es_despido()
    {
        var e = Assert.Throws<ErrorValidacion>(() => Calculadora.Calcular(new SolicitudIndemnizacion(
            TipoContrato.TerminoFijo, new(2026, 1, 1), new(2026, 6, 30), 2_000_000m, FechaFinPactada: new(2026, 6, 30))));
        Assert.Contains("vencimiento", e.Errores["FechaFinPactada"][0]);
    }

    [Fact]
    public void Tipo_de_contrato_desconocido_es_invalido()
    {
        var e = Assert.Throws<ErrorValidacion>(() => Calculadora.Calcular(new SolicitudIndemnizacion(
            (TipoContrato)99, new(2026, 1, 1), new(2026, 6, 30), 2_000_000m)));
        Assert.True(e.Errores.ContainsKey("TipoContrato"));
    }

    [Theory]
    [InlineData(1, 0, 0, 1)]
    [InlineData(360, 1, 0, 0)]
    [InlineData(395, 1, 1, 5)]
    [InlineData(1079, 2, 11, 29)]
    public void Tiempo_de_servicio_se_desglosa_en_anios_meses_y_dias(int dias, int anios, int meses, int resto)
    {
        Assert.Equal(new TiempoServicio(dias, anios, meses, resto), TiempoServicio.DesdeDias(dias));
    }
}
