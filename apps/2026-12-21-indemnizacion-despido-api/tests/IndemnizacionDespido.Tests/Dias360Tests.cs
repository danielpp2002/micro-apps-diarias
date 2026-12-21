using IndemnizacionDespido.Api.Dominio;

namespace IndemnizacionDespido.Tests;

public class Dias360Tests
{
    [Theory]
    [InlineData("2026-01-01", "2026-12-31", 360)]
    [InlineData("2026-01-01", "2026-01-01", 1)]
    [InlineData("2026-02-01", "2026-02-28", 30)]
    [InlineData("2024-02-01", "2024-02-29", 30)]
    [InlineData("2026-10-01", "2026-12-31", 90)]
    [InlineData("2023-07-01", "2025-12-31", 900)]
    public void Cuenta_con_meses_de_30_dias(string inicio, string fin, int esperado)
    {
        Assert.Equal(esperado, Dias360.Entre(DateOnly.Parse(inicio), DateOnly.Parse(fin)));
    }

    [Fact]
    public void Fin_anterior_al_inicio_da_cero()
    {
        Assert.Equal(0, Dias360.Entre(new(2026, 5, 2), new(2026, 5, 1)));
    }
}
