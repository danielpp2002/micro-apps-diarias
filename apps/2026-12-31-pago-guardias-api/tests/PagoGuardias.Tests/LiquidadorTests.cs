using PagoGuardias.Api.Dominio;
using static PagoGuardias.Tests.Datos;

namespace PagoGuardias.Tests;

public class LiquidadorTests
{
    private static PagoPersona Pago(Solicitud solicitud, string persona = "Ana") =>
        Assert.Single(Liquidar(solicitud).Personas, p => p.Persona == persona);

    /// <summary>Extra de Ana en un solo tramo: su factor y su hora ordinaria.</summary>
    private static LineaExtra Extra(string inicio, string fin) =>
        Assert.Single(Pago(Solicitud(Calendario(), ("Ana", inicio, fin))).Extras);

    // --- Disponibilidad ---------------------------------------------------------------------------------------

    [Fact]
    public void No_paga_disponibilidad_durante_la_jornada_ordinaria()
    {
        // Martes 08:00 a miércoles 08:00: las 9 horas de la jornada del martes ya están en el salario.
        var pago = Pago(Solicitud(Calendario(("Ana", "2026-12-29 08:00", "2026-12-30 08:00"))));
        Assert.Equal([new LineaDisponibilidad(TipoDia.Habil, 15, 3000, 45_000)], pago.Disponibilidad);
        Assert.Equal(45_000, pago.Total);
    }

    [Fact]
    public void Separa_las_horas_por_tipo_de_dia()
    {
        // Jueves 31 de diciembre a sábado 2 de enero, con el festivo en medio.
        var pago = Pago(Solicitud(Calendario(("Ana", "2026-12-31 17:00", "2027-01-02 10:00"))));
        Assert.Equal(
            [
                new LineaDisponibilidad(TipoDia.Habil, 7, 3000, 21_000),
                new LineaDisponibilidad(TipoDia.Sabado, 10, 4000, 40_000),
                new LineaDisponibilidad(TipoDia.DomingoFestivo, 24, 5000, 120_000),
            ], pago.Disponibilidad);
    }

    [Theory]
    [InlineData(false, 24)]
    [InlineData(true, 15)]
    public void El_sabado_solo_es_jornada_si_se_indica(bool incluye, int horas)
    {
        var solicitud = Solicitud(Calendario(("Ana", "2027-01-02 00:00", "2027-01-03 00:00")));
        Assert.Equal(horas, Pago(solicitud with { Jornada = new(null, null, incluye) }).HorasDisponible);
    }

    [Fact]
    public void Un_festivo_entre_semana_no_tiene_jornada() =>
        Assert.Equal(24, Pago(Solicitud(Calendario(("Ana", "2026-12-25 00:00", "2026-12-26 00:00")))).HorasDisponible);

    [Fact]
    public void Las_guardias_cruzadas_se_pagan_una_vez_y_avisan()
    {
        var pago = Pago(Solicitud(Calendario(
            ("Ana", "2026-12-27 00:00", "2026-12-27 12:00"), ("ana", "2026-12-27 06:00", "2026-12-27 18:00"))));
        Assert.Equal(18, pago.HorasDisponible);
        Assert.Equal(2, pago.Guardias);
        Assert.Contains("una sola vez", Assert.Single(pago.Avisos));
    }

    [Fact]
    public void El_corte_de_mes_reparte_la_guardia_sin_perder_ni_repetir_horas()
    {
        var todo = Solicitud(Calendario(("Ana", "2026-12-31 08:00", "2027-01-01 08:00")),
            ("Ana", "2026-12-31 23:00", "2027-01-01 01:00"));
        var diciembre = Pago(todo with { Hasta = new(2026, 12, 31) });
        var enero = Pago(todo with { Desde = new(2027, 1, 1) });
        var completa = Pago(todo);

        Assert.Equal((6, 1), (diciembre.HorasDisponible, diciembre.HorasExtra));
        Assert.Equal((7, 1), (enero.HorasDisponible, enero.HorasExtra));
        Assert.Equal(completa.Total, diciembre.Total + enero.Total);
    }

    [Fact]
    public void Quien_no_tiene_guardias_en_el_periodo_no_aparece() =>
        Assert.Empty(Liquidar(Solicitud(Calendario(("Ana", "2026-12-29 08:00", "2026-12-30 08:00"))) with { Desde = new(2027, 1, 1) }).Personas);

    // --- Horas extra ------------------------------------------------------------------------------------------

    [Fact]
    public void Lo_atendido_se_paga_como_extra_y_deja_de_ser_disponibilidad()
    {
        // Domingo: media hora diurna y una hora nocturna.
        var pago = Pago(Solicitud(Calendario(("Ana", "2026-12-27 08:00", "2026-12-28 08:00")),
            ("Ana", "2026-12-27 18:30", "2026-12-27 20:00")));

        Assert.Equal(
            [
                new LineaExtra("Hora extra diurna en domingo o festivo", 0.5m, 20_000, 2.15m, 21_500),
                new LineaExtra("Hora extra nocturna en domingo o festivo", 1, 20_000, 2.65m, 53_000),
            ], pago.Extras);
        Assert.Equal(
            [new(TipoDia.Habil, 8, 3000, 24_000), new LineaDisponibilidad(TipoDia.DomingoFestivo, 14.5m, 5000, 72_500)],
            pago.Disponibilidad);
        Assert.Equal(171_000, pago.Total);
        Assert.Empty(pago.Avisos);
    }

    [Theory]
    // Miércoles hábil: los límites de la noche.
    [InlineData("2026-12-30 18:00", "2026-12-30 19:00", 1.25)]
    [InlineData("2026-12-30 19:00", "2026-12-30 20:00", 1.75)]
    [InlineData("2026-12-30 05:00", "2026-12-30 06:00", 1.75)]
    [InlineData("2026-12-30 06:00", "2026-12-30 07:00", 1.25)]
    // Antes del 25 de diciembre de 2025 la noche empezaba a las 21:00.
    [InlineData("2025-12-24 19:00", "2025-12-24 20:00", 1.25)]
    [InlineData("2025-12-26 19:00", "2025-12-26 20:00", 1.75)]
    // El recargo dominical sube cada julio: 80, 90 y 100 %.
    [InlineData("2026-06-28 10:00", "2026-06-28 11:00", 2.05)]
    [InlineData("2026-07-05 10:00", "2026-07-05 11:00", 2.15)]
    [InlineData("2027-07-04 10:00", "2027-07-04 11:00", 2.25)]
    [InlineData("2027-07-04 20:00", "2027-07-04 21:00", 2.75)]
    public void Aplica_el_factor_vigente(string inicio, string fin, decimal factor) =>
        Assert.Equal(factor, Extra(inicio, fin).Factor);

    [Theory]
    [InlineData("2026-07-14 18:00", "2026-07-14 19:00", 19_090.91)]
    [InlineData("2026-07-15 18:00", "2026-07-15 19:00", 20_000)]
    public void La_hora_ordinaria_cambia_con_la_jornada_de_42_horas(string inicio, string fin, decimal hora) =>
        Assert.Equal(hora, Extra(inicio, fin).HoraOrdinaria);

    [Fact]
    public void Una_atencion_que_cruza_el_cambio_de_norma_usa_ambas()
    {
        var pago = Pago(Solicitud(Calendario(), ("Ana", "2026-07-14 23:00", "2026-07-15 01:00")));
        // 4.200.000 / 220 × 1,75 + 4.200.000 / 210 × 1,75
        Assert.Equal([35_000, 33_409], pago.Extras.Select(e => e.Valor).OrderDescending());
    }

    [Fact]
    public void Lo_atendido_en_la_jornada_no_se_paga_aparte()
    {
        var pago = Pago(Solicitud(Calendario(("Ana", "2026-12-29 08:00", "2026-12-30 08:00")),
            ("Ana", "2026-12-29 16:30", "2026-12-29 18:00")));
        Assert.Equal(new LineaExtra("Hora extra diurna", 1, 20_000, 1.25m, 25_000), Assert.Single(pago.Extras));
        Assert.Equal(14, pago.HorasDisponible);
        Assert.Contains("0,5 h atendidas en la jornada", Assert.Single(pago.Avisos));
    }

    [Fact]
    public void Avisa_si_atendio_fuera_de_su_guardia() =>
        Assert.Contains("fuera de sus guardias", Assert.Single(Pago(
            Solicitud(Calendario(("Luis", "2026-12-29 08:00", "2026-12-30 08:00")), ("Ana", "2026-12-29 20:00", "2026-12-29 21:00"))).Avisos));

    [Theory]
    [InlineData("2026-12-29 21:00", false)]
    [InlineData("2026-12-29 21:01", true)]
    public void Avisa_al_pasar_dos_horas_extra_en_un_dia(string fin, bool avisa)
    {
        var pago = Pago(Solicitud(Calendario(("Ana", "2026-12-29 08:00", "2026-12-30 08:00")), ("Ana", "2026-12-29 19:00", fin)));
        Assert.Equal(avisa, pago.Avisos.Any(a => a.StartsWith("2026-12-29:")));
    }

    [Theory]
    [InlineData(12, false)]
    [InlineData(13, true)]
    public void El_limite_semanal_cuenta_de_lunes_a_domingo(int horasEnLaSemana, bool avisa)
    {
        // El domingo 27 pertenece a la semana anterior: sus horas no deben sumarse a la del lunes 28.
        var pago = Pago(Solicitud(Calendario(("Ana", "2026-12-26 00:00", "2027-01-04 00:00")),
            ("Ana", "2026-12-27 10:00", "2026-12-27 12:00"),
            ("Ana", "2027-01-03 06:00", $"2027-01-03 {6 + horasEnLaSemana}:00")));
        Assert.Equal(avisa, pago.Avisos.Any(a => a.StartsWith("Semana del 2026-12-28")));
    }

    [Fact]
    public void El_total_es_la_suma_de_lo_que_se_muestra()
    {
        var liquidacion = Liquidar(Solicitud(
            Calendario(("Ana", "2026-12-26 08:00", "2026-12-28 08:00"), ("Luis", "2026-12-28 08:00", "2026-12-29 08:00")),
            ("Ana", "2026-12-26 18:07", "2026-12-26 19:20"), ("Luis", "2026-12-28 22:13", "2026-12-29 00:01")));
        Assert.Equal(liquidacion.Total, liquidacion.Personas.Sum(p => p.Disponibilidad.Sum(d => d.Valor) + p.Extras.Sum(e => e.Valor)));
        Assert.All(liquidacion.Personas, p => Assert.Equal(decimal.Truncate(p.Total), p.Total));
    }

    [Fact]
    public void Las_atenciones_con_zona_se_convierten_a_hora_de_Colombia()
    {
        var solicitud = Solicitud(Calendario()) with
        {
            Atenciones = [new("Ana", new(2026, 12, 31, 0, 0, 0, DateTimeKind.Utc), new(2026, 12, 31, 1, 0, 0, DateTimeKind.Utc))],
        };
        // Medianoche UTC son las 19:00 en Bogotá.
        Assert.Equal(1.75m, Assert.Single(Pago(solicitud).Extras).Factor);
    }
}
