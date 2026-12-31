using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Options;
using PagoGuardias.Api;

namespace PagoGuardias.Tests;

public class ApiTests(WebApplicationFactory<Program> fabrica) : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _cliente = fabrica.CreateClient();

    private async Task<JsonObject> Ejemplo() => new()
    {
        ["calendario"] = await _cliente.GetStringAsync("/ejemplo.ics"),
        ["tarifas"] = new JsonObject { ["habil"] = 3000, ["sabado"] = 4000, ["domingoFestivo"] = 5000 },
        ["personas"] = new JsonArray(new JsonObject { ["nombre"] = "ana", ["salarioMensual"] = 4_200_000 }),
        ["atenciones"] = new JsonArray(new JsonObject
        {
            ["persona"] = "Ana", ["inicio"] = "2026-12-27T18:30", ["fin"] = "2026-12-27T20:00",
        }),
    };

    private static async Task<JsonElement> Leer(HttpResponseMessage respuesta, HttpStatusCode esperado)
    {
        Assert.Equal(esperado, respuesta.StatusCode);
        return await respuesta.Content.ReadFromJsonAsync<JsonElement>();
    }

    [Fact]
    public async Task Lee_el_calendario_de_ejemplo()
    {
        var json = await Leer(await _cliente.PostAsJsonAsync("/api/calendarios", new { calendario = await _cliente.GetStringAsync("/ejemplo.ics") }), HttpStatusCode.OK);
        Assert.Equal(["Ana", "Luis", "Marta"], json.GetProperty("personas").EnumerateArray().Select(p => p.GetString()));
        Assert.Equal(14, json.GetProperty("guardias").GetArrayLength());
        Assert.Equal("2026-12-24T08:00:00", json.GetProperty("guardias")[0].GetProperty("inicio").GetString());
        Assert.Equal("Cena del equipo", Assert.Single(json.GetProperty("ignorados").EnumerateArray()).GetProperty("titulo").GetString());
    }

    [Fact]
    public async Task Paga_un_periodo_con_las_normas_reales()
    {
        var solicitud = await Ejemplo();
        solicitud["desde"] = "2026-12-27";
        solicitud["hasta"] = "2026-12-28";
        var json = await Leer(await _cliente.PostAsJsonAsync("/api/pagos", solicitud), HttpStatusCode.OK);

        var ana = json.GetProperty("personas")[0];
        Assert.Equal("ana", ana.GetProperty("persona").GetString());
        Assert.Equal(171_000, ana.GetProperty("total").GetDecimal());
        Assert.Equal("DomingoFestivo", ana.GetProperty("disponibilidad")[1].GetProperty("dia").GetString());
        // Marta, lunes 28: de 17:00 a medianoche. Luis, domingo 27: de medianoche a 08:00.
        Assert.Equal([171_000, 40_000, 21_000], json.GetProperty("personas").EnumerateArray().Select(p => p.GetProperty("total").GetDecimal()));
        Assert.Equal(232_000, json.GetProperty("total").GetDecimal());
    }

    [Theory]
    [InlineData("08:00", "17:00")]
    [InlineData("08:00:00", "17:00:00")]
    public async Task La_jornada_propia_cambia_lo_que_se_paga(string inicio, string fin)
    {
        var solicitud = await Ejemplo();
        solicitud["desde"] = "2026-12-28";
        solicitud["hasta"] = "2026-12-28";
        solicitud["jornada"] = new JsonObject { ["inicio"] = inicio, ["fin"] = "20:00" };
        var corta = await Leer(await _cliente.PostAsJsonAsync("/api/pagos", solicitud), HttpStatusCode.OK);
        solicitud["jornada"] = new JsonObject { ["inicio"] = inicio, ["fin"] = fin };
        var normal = await Leer(await _cliente.PostAsJsonAsync("/api/pagos", solicitud), HttpStatusCode.OK);
        // Marta deja de tener tres horas disponibles si la jornada va hasta las 20:00.
        Assert.Equal(9_000, normal.GetProperty("total").GetDecimal() - corta.GetProperty("total").GetDecimal());
    }

    [Fact]
    public async Task Descarga_el_csv_con_tildes_para_Excel()
    {
        var respuesta = await _cliente.PostAsJsonAsync("/api/pagos/csv", await Ejemplo());
        Assert.Equal("text/csv", respuesta.Content.Headers.ContentType!.MediaType);
        var bytes = await respuesta.Content.ReadAsByteArrayAsync();
        Assert.Equal(Encoding.UTF8.GetPreamble(), bytes[..3]);
        Assert.Contains("ana;Hora extra nocturna en domingo o festivo;1;20000;2,65;53000", Encoding.UTF8.GetString(bytes));
    }

    [Theory]
    [InlineData("calendario", "\"\"", "calendario")]
    [InlineData("calendario", "\"hola\"", "calendario")]
    [InlineData("tarifas", "null", "tarifas.habil")]
    [InlineData("tarifas", "{\"habil\":1,\"sabado\":-1,\"domingoFestivo\":1}", "tarifas.sabado")]
    [InlineData("desde", "\"2025-01-01\"", "desde")]
    [InlineData("jornada", "{\"inicio\":\"17:00\",\"fin\":\"08:00\"}", "jornada")]
    [InlineData("personas", "[]", "atenciones[0].persona")]
    [InlineData("personas", "[null]", "personas[0].nombre")]
    [InlineData("personas", "[{\"nombre\":\"Ana\",\"salarioMensual\":0}]", "personas[0].salarioMensual")]
    [InlineData("personas", "[{\"nombre\":\"Ana\",\"salarioMensual\":1},{\"nombre\":\"ANA\",\"salarioMensual\":1}]", "personas[1].nombre")]
    [InlineData("atenciones", "[null]", "atenciones[0].persona")]
    [InlineData("atenciones", "[{\"persona\":\"Ana\",\"inicio\":\"2026-12-27T10:00\"}]", "atenciones[0].fin")]
    [InlineData("atenciones", "[{\"persona\":\"Ana\",\"inicio\":\"2026-12-27T10:00\",\"fin\":\"2026-12-27T09:00\"}]", "atenciones[0].fin")]
    [InlineData("atenciones", "[{\"persona\":\"Ana\",\"inicio\":\"2026-12-27T10:00\",\"fin\":\"2026-12-29T09:00\"}]", "atenciones[0].fin")]
    [InlineData("atenciones", "[{\"persona\":\"Ana\",\"inicio\":\"2026-12-27T10:00\",\"fin\":\"2026-12-27T12:00\"},{\"persona\":\"ana\",\"inicio\":\"2026-12-27T11:00\",\"fin\":\"2026-12-27T13:00\"}]", "atenciones[1].inicio")]
    public async Task Los_errores_dicen_que_campo_corregir(string propiedad, string valor, string campo)
    {
        var solicitud = await Ejemplo();
        solicitud[propiedad] = JsonNode.Parse(valor);
        var json = await Leer(await _cliente.PostAsJsonAsync("/api/pagos", solicitud), HttpStatusCode.BadRequest);
        Assert.Equal([campo], json.GetProperty("errors").EnumerateObject().Select(e => e.Name));
    }

    [Theory]
    [InlineData("{")]
    [InlineData("{\"desde\":\"ayer\"}")]
    [InlineData("null")]
    public async Task Un_json_mal_escrito_responde_400(string cuerpo)
    {
        using var desarrollo = fabrica.WithWebHostBuilder(b => b.UseEnvironment("Development"));
        var respuesta = await desarrollo.CreateClient().PostAsync("/api/pagos", new StringContent(cuerpo, Encoding.UTF8, "application/json"));
        Assert.Equal(HttpStatusCode.BadRequest, respuesta.StatusCode);
    }

    [Fact]
    public async Task Las_normas_configuradas_son_las_que_se_prueban()
    {
        var esperadas = JsonSerializer.Serialize(Datos.Normas, new JsonSerializerOptions(JsonSerializerDefaults.Web) { Converters = { new HoraJsonConverter() } });
        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(esperadas), JsonNode.Parse(await _cliente.GetStringAsync("/api/normas"))));
    }

    [Fact]
    public void No_arranca_con_normas_incompletas()
    {
        using var rota = fabrica.WithWebHostBuilder(b => b.UseSetting("Normas:Vigencias:1:HorasMes", "0"));
        Assert.Throws<OptionsValidationException>(() => rota.CreateClient());
    }
}
