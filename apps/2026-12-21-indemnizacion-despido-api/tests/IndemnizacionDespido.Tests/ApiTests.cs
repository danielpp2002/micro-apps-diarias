using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;

namespace IndemnizacionDespido.Tests;

public class ApiTests(WebApplicationFactory<Program> fabrica) : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _cliente = fabrica.CreateClient();

    [Fact]
    public async Task Post_indefinido_devuelve_valor_regla_y_lineas()
    {
        var respuesta = await _cliente.PostAsJsonAsync("/api/indemnizaciones", new
        {
            tipoContrato = "Indefinido",
            fechaIngreso = "2023-07-01",
            fechaTerminacion = "2025-12-31",
            salarioMensual = 1_500_000,
        });

        Assert.Equal(HttpStatusCode.OK, respuesta.StatusCode);
        var json = await respuesta.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(3_000_000m, json.GetProperty("valor").GetDecimal());
        Assert.Equal(60m, json.GetProperty("diasIndemnizacion").GetDecimal());
        Assert.Equal("Indefinido", json.GetProperty("tipoContrato").GetString());
        Assert.Equal(2, json.GetProperty("tiempoServicio").GetProperty("anios").GetInt32());
        Assert.Equal(2, json.GetProperty("lineas").GetArrayLength());
    }

    [Fact]
    public async Task Post_termino_fijo_usa_la_fecha_pactada()
    {
        var respuesta = await _cliente.PostAsJsonAsync("/api/indemnizaciones", new
        {
            tipoContrato = "TerminoFijo",
            fechaIngreso = "2026-01-01",
            fechaTerminacion = "2026-09-30",
            fechaFinPactada = "2026-12-31",
            salarioMensual = 3_000_000,
        });

        var json = await respuesta.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(9_000_000m, json.GetProperty("valor").GetDecimal());
    }

    [Fact]
    public async Task Post_invalido_devuelve_400_con_errores_por_campo()
    {
        var respuesta = await _cliente.PostAsJsonAsync("/api/indemnizaciones", new
        {
            tipoContrato = "TerminoFijo",
            fechaIngreso = "2026-06-01",
            fechaTerminacion = "2026-01-01",
            salarioMensual = 100,
        });

        Assert.Equal(HttpStatusCode.BadRequest, respuesta.StatusCode);
        var errores = (await respuesta.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("errors");
        Assert.True(errores.TryGetProperty("SalarioMensual", out _));
        Assert.True(errores.TryGetProperty("FechaTerminacion", out _));
        Assert.True(errores.TryGetProperty("FechaFinPactada", out _));
    }

    [Fact]
    public async Task Post_con_tipo_de_contrato_desconocido_devuelve_400()
    {
        var respuesta = await _cliente.PostAsJsonAsync("/api/indemnizaciones", new
        {
            tipoContrato = "Aprendizaje",
            fechaIngreso = "2026-01-01",
            fechaTerminacion = "2026-06-30",
            salarioMensual = 2_000_000,
        });

        Assert.Equal(HttpStatusCode.BadRequest, respuesta.StatusCode);
    }

    [Fact]
    public async Task Get_salario_minimo_de_un_anio()
    {
        var json = await _cliente.GetFromJsonAsync<JsonElement>("/api/salario-minimo/2026");
        Assert.Equal(1_750_905m, json.GetProperty("valor").GetDecimal());
    }

    [Fact]
    public async Task Get_salario_minimo_lista_los_anios_configurados()
    {
        var json = await _cliente.GetFromJsonAsync<JsonElement>("/api/salario-minimo");
        Assert.Equal(3, json.GetArrayLength());
        Assert.Equal(2024, json[0].GetProperty("anio").GetInt32());
    }

    [Fact]
    public async Task Get_salario_minimo_sin_configurar_devuelve_404()
    {
        var respuesta = await _cliente.GetAsync("/api/salario-minimo/1999");
        Assert.Equal(HttpStatusCode.NotFound, respuesta.StatusCode);
    }

    [Fact]
    public async Task La_raiz_sirve_el_formulario()
    {
        var html = await _cliente.GetStringAsync("/");
        Assert.Contains("Indemnización por despido", html);
    }
}
