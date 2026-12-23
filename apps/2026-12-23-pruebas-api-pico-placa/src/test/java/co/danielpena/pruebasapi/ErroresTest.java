package co.danielpena.pruebasapi;

import static co.danielpena.pruebasapi.soporte.ClientePicoPlaca.calendario;
import static co.danielpena.pruebasapi.soporte.ClientePicoPlaca.consultar;
import static co.danielpena.pruebasapi.soporte.ClientePicoPlaca.festivos;
import static co.danielpena.pruebasapi.soporte.ClientePicoPlaca.problema;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import co.danielpena.pruebasapi.soporte.PruebaDeApi;

@PruebaDeApi
@DisplayName("Errores (RFC 7807)")
class ErroresTest {

    private static final String FECHA = "2026-12-22T07:00:00";

    @ParameterizedTest(name = "\"{0}\"")
    @ValueSource(strings = {"gotham", "", "bogotá"})
    void ciudadDesconocida(String ciudad) {
        consultar(ciudad, "ABC126", FECHA).then()
                .spec(problema(404, "Ciudad no encontrada"))
                .body("detail", containsString("'" + ciudad + "'"));
    }

    @ParameterizedTest(name = "\"{0}\"")
    @ValueSource(strings = {"", "123", "AB1234", "ABC12", "ABC1234", "ÑBC123", "ABC12'; DROP TABLE x"})
    void placaInvalida(String placa) {
        consultar("bogota", placa, FECHA).then()
                .spec(problema(400, "Dato inválido"))
                .body("detail", containsString("formato colombiano"));
    }

    @ParameterizedTest(name = "\"{0}\"")
    @ValueSource(strings = {"mañana", "2026-12-22", "22/12/2026 07:00", "2026-02-30T07:00:00", "2026-12-22T25:00:00"})
    void fechaHoraInvalida(String fechaHora) {
        consultar("bogota", "ABC126", fechaHora).then()
                .spec(problema(400, "Formato inválido"))
                .body("detail", equalTo("El valor '" + fechaHora + "' no es válido para 'fechaHora'"));
    }

    @ParameterizedTest(name = "\"{0}\"")
    @ValueSource(strings = {"2026-13", "diciembre", "12-2026"})
    void mesInvalido(String mes) {
        calendario("bogota", "ABC126", mes).then().spec(problema(400, "Formato inválido"));
    }

    @ParameterizedTest(name = "falta {0}")
    @ValueSource(strings = {"ciudad", "placa"})
    void parametroObligatorioAusente(String ausente) {
        String presente = ausente.equals("ciudad") ? "placa" : "ciudad";
        given().queryParam(presente, presente.equals("placa") ? "ABC126" : "bogota")
                .get("/pico-placa").then()
                .spec(problema(400, "Falta un parámetro"))
                .body("detail", equalTo("El parámetro '" + ausente + "' es obligatorio"));
    }

    @ParameterizedTest
    @ValueSource(ints = {1983, 2201, -1})
    void anioFueraDeRango(int anio) {
        festivos(anio).then().spec(problema(400, "Dato inválido"));
    }

    @Test
    void anioQueNoEsNumero() {
        festivos("dosmil").then().spec(problema(400, "Formato inválido"));
    }

    @Test
    void laApiEsDeSoloLectura() {
        given().post("/pico-placa").then().statusCode(405).header("Allow", equalTo("GET"));
    }
}
