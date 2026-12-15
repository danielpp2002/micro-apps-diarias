using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;

namespace LiquidacionPrestaciones.Tests;

public class ApiTests(WebApplicationFactory<Program> fabrica) : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _cliente = fabrica.CreateClient();

    [Fact]
    public async Task Post_liquidaciones_devuelve_el_total()
    {
        var respuesta = await _cliente.PostAsJsonAsync("/api/liquidaciones", new
        {
            fechaIngreso = "2026-01-01",
            fechaCorte = "2026-12-31",
            salarioMensual = 1_750_905,
        });

        Assert.Equal(HttpStatusCode.OK, respuesta.StatusCode);
        var json = await respuesta.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(4_115_453m, json.GetProperty("total").GetDecimal());
        Assert.Equal(4, json.GetProperty("conceptos").GetArrayLength());
    }

    [Fact]
    public async Task Post_invalido_devuelve_400_con_errores_por_campo()
    {
        var respuesta = await _cliente.PostAsJsonAsync("/api/liquidaciones", new
        {
            fechaIngreso = "2026-06-01",
            fechaCorte = "2026-01-01",
            salarioMensual = 100,
        });

        Assert.Equal(HttpStatusCode.BadRequest, respuesta.StatusCode);
        var json = await respuesta.Content.ReadFromJsonAsync<JsonElement>();
        var errores = json.GetProperty("errors");
        Assert.True(errores.TryGetProperty("SalarioMensual", out _));
        Assert.True(errores.TryGetProperty("FechaCorte", out _));
    }

    [Fact]
    public async Task Get_parametros_del_anio_configurado()
    {
        var json = await _cliente.GetFromJsonAsync<JsonElement>("/api/parametros/2026");
        Assert.Equal(1_750_905m, json.GetProperty("salarioMinimo").GetDecimal());
        Assert.Equal(249_095m, json.GetProperty("auxilioTransporte").GetDecimal());
    }

    [Fact]
    public async Task Get_parametros_de_anio_sin_configurar_devuelve_404()
    {
        var respuesta = await _cliente.GetAsync("/api/parametros/1999");
        Assert.Equal(HttpStatusCode.NotFound, respuesta.StatusCode);
    }

    [Fact]
    public async Task Raiz_sirve_el_formulario_web()
    {
        var html = await _cliente.GetStringAsync("/");
        Assert.Contains("Liquidación de prestaciones", html);
    }
}
