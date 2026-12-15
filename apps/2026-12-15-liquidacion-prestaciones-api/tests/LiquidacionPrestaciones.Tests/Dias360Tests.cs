using LiquidacionPrestaciones.Api.Dominio;

namespace LiquidacionPrestaciones.Tests;

public class Dias360Tests
{
    [Theory]
    [InlineData("2026-01-01", "2026-06-30", 180)]
    [InlineData("2026-01-01", "2026-12-31", 360)]
    [InlineData("2026-02-01", "2026-02-28", 30)] // febrero no bisiesto cuenta 30
    [InlineData("2024-02-01", "2024-02-29", 30)] // febrero bisiesto cuenta 30
    [InlineData("2026-01-31", "2026-02-01", 2)]
    [InlineData("2026-03-15", "2026-04-14", 30)]
    [InlineData("2026-05-10", "2026-05-10", 1)]
    [InlineData("2024-01-01", "2025-12-31", 720)]
    public void Cuenta_dias_con_anio_comercial(string inicio, string fin, int esperado)
    {
        Assert.Equal(esperado, Dias360.Entre(DateOnly.Parse(inicio), DateOnly.Parse(fin)));
    }

    [Fact]
    public void Devuelve_cero_si_el_fin_es_anterior_al_inicio()
    {
        Assert.Equal(0, Dias360.Entre(new DateOnly(2026, 5, 2), new DateOnly(2026, 5, 1)));
    }
}
