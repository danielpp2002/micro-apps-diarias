using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;

namespace ExtractoClaro.Tests;

public class ApiTests(WebApplicationFactory<Program> fabrica) : IClassFixture<WebApplicationFactory<Program>>
{
    private const string Analisis = "/api/extractos/analisis";
    private const string Csv = "Fecha;Descripción;Valor\n05/10/2026;Tienda Don Pepe;-15.000";
    private readonly HttpClient _cliente = fabrica.CreateClient();

    private static MultipartFormDataContent Formulario(byte[] archivo, params (string Campo, string Valor)[] campos)
    {
        var formulario = new MultipartFormDataContent { { new ByteArrayContent(archivo), "archivo", "extracto.csv" } };
        foreach (var (campo, valor) in campos) formulario.Add(new StringContent(valor), campo);
        return formulario;
    }

    private async Task<JsonElement> Leer(HttpResponseMessage respuesta, HttpStatusCode esperado)
    {
        Assert.Equal(esperado, respuesta.StatusCode);
        return await respuesta.Content.ReadFromJsonAsync<JsonElement>();
    }

    [Fact]
    public async Task Analiza_el_extracto_de_ejemplo_con_las_reglas_reales()
    {
        var ejemplo = await _cliente.GetByteArrayAsync("/ejemplo.csv");
        var json = await Leer(await _cliente.PostAsync(Analisis, Formulario(ejemplo)), HttpStatusCode.OK);

        Assert.Equal(8_400_000, json.GetProperty("ingresos").GetDecimal());
        Assert.Equal(3, json.GetProperty("meses").GetArrayLength());
        Assert.Equal(-300_000, json.GetProperty("movimientosPropios").GetDecimal());
        Assert.Equal(4_965.60m, json.GetProperty("costosBancarios").GetProperty("cuatroPorMil").GetDecimal());
        Assert.Equal(
            ["PAGO PSE ARRIENDO APTO", "SMART FIT BOGOTA", "NETFLIX COM", "CUOTA DE MANEJO TARJETA"],
            json.GetProperty("cobrosRecurrentes").EnumerateArray().Select(c => c.GetProperty("comercio").GetString()));
        Assert.Equal(94_300, Assert.Single(json.GetProperty("posiblesDuplicados").EnumerateArray()).GetProperty("valor").GetDecimal());
        Assert.Equal(34, Assert.Single(json.GetProperty("filasIgnoradas").EnumerateArray()).GetProperty("linea").GetInt32());
    }

    [Fact]
    public async Task El_saldo_del_ejemplo_cuadra_con_los_movimientos_leidos()
    {
        var ejemplo = await _cliente.GetByteArrayAsync("/ejemplo.csv");
        var json = await Leer(await _cliente.PostAsync(Analisis, Formulario(ejemplo)), HttpStatusCode.OK);
        var suma = json.GetProperty("movimientos").EnumerateArray().Sum(m => m.GetProperty("valor").GetDecimal());
        Assert.Equal(4_825_784.40m, 350_000m + suma);
        Assert.Equal(suma, json.GetProperty("neto").GetDecimal() + json.GetProperty("movimientosPropios").GetDecimal());
    }

    [Fact]
    public async Task Acepta_latin1_reglas_propias_y_umbral()
    {
        var formulario = Formulario(Encoding.Latin1.GetBytes(Csv),
            ("regla", "don pepe=Mercado"), ("regla", "otra=Otra"), ("umbralHormiga", "10000"));
        var json = await Leer(await _cliente.PostAsync(Analisis, formulario), HttpStatusCode.OK);

        var movimiento = json.GetProperty("movimientos")[0];
        Assert.Equal("Mercado", movimiento.GetProperty("categoria").GetString());
        Assert.Equal("Gasto", movimiento.GetProperty("tipo").GetString());
        Assert.Equal(0, json.GetProperty("gastosHormiga").GetProperty("compras").GetInt32());
    }

    [Theory]
    [InlineData("hola", "regla", "a=b", "archivo")]
    [InlineData(Csv, "regla", "sin igual", "regla")]
    [InlineData(Csv, "umbralHormiga", "0", "umbralHormiga")]
    [InlineData(Csv, "umbralHormiga", "mucho", "umbralHormiga")]
    public async Task Los_errores_dicen_que_campo_corregir(string csv, string campo, string valor, string campoConError)
    {
        var json = await Leer(
            await _cliente.PostAsync(Analisis, Formulario(Encoding.UTF8.GetBytes(csv), (campo, valor))), HttpStatusCode.BadRequest);
        Assert.True(json.GetProperty("errors").TryGetProperty(campoConError, out _));
    }

    [Fact]
    public async Task Rechaza_la_peticion_sin_archivo_y_el_archivo_muy_grande()
    {
        var sinArchivo = new MultipartFormDataContent { { new StringContent("a=b"), "regla" } };
        var json = await Leer(await _cliente.PostAsync(Analisis, sinArchivo), HttpStatusCode.BadRequest);
        Assert.Contains("Adjunta", json.GetProperty("errors").GetProperty("archivo")[0].GetString());

        json = await Leer(await _cliente.PostAsync(Analisis, Formulario(new byte[2 * 1024 * 1024 + 1])), HttpStatusCode.BadRequest);
        Assert.Contains("2 MB", json.GetProperty("errors").GetProperty("archivo")[0].GetString());
    }

    [Fact]
    public async Task Exporta_un_csv_que_la_misma_api_puede_volver_a_leer()
    {
        var respuesta = await _cliente.PostAsync("/api/extractos/categorizado", Formulario(Encoding.UTF8.GetBytes(Csv)));
        Assert.Equal("text/csv", respuesta.Content.Headers.ContentType!.MediaType);
        var bytes = await respuesta.Content.ReadAsByteArrayAsync();
        Assert.Equal(Encoding.UTF8.GetPreamble(), bytes[..3]);

        var json = await Leer(await _cliente.PostAsync(Analisis, Formulario(bytes)), HttpStatusCode.OK);
        Assert.Equal(-15_000, json.GetProperty("movimientos")[0].GetProperty("valor").GetDecimal());
    }

    [Fact]
    public async Task Lista_las_categorias_configuradas()
    {
        var json = await _cliente.GetFromJsonAsync<JsonElement>("/api/categorias");
        Assert.Contains("Mercado", json.EnumerateArray().Select(c => c.GetProperty("categoria").GetString()));
    }
}
