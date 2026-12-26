using ExtractoClaro.Api.Dominio;

namespace ExtractoClaro.Tests;

public class InterpreteMontosTests
{
    [Theory]
    [InlineData("1.234.567,89", "1234567.89")]
    [InlineData("1,234,567.89", "1234567.89")]
    [InlineData("45.000", "45000")]
    [InlineData("45,000", "45000")]
    [InlineData("45000", "45000")]
    [InlineData("45000,5", "45000.5")]
    [InlineData("45000.50", "45000.50")]
    [InlineData("0.500", "0.500")]
    [InlineData("$ -45.000,00", "-45000")]
    [InlineData("-$45.000", "-45000")]
    [InlineData("(45.000)", "-45000")]
    [InlineData("45.000-", "-45000")]
    [InlineData("+45.000", "45000")]
    [InlineData("COP 45.000", "45000")]
    public void Interpreta_los_formatos_de_los_bancos(string texto, string esperado) =>
        Assert.Equal(decimal.Parse(esperado, System.Globalization.CultureInfo.InvariantCulture), InterpreteMontos.Interpretar(texto));

    [Theory]
    [InlineData("")]
    [InlineData("N/A")]
    [InlineData("1.23.456")]
    [InlineData("1.234,567.89")]
    [InlineData("--5")]
    [InlineData("99999999999999999")]
    public void Devuelve_null_si_no_es_un_valor_confiable(string texto) =>
        Assert.Null(InterpreteMontos.Interpretar(texto));
}
