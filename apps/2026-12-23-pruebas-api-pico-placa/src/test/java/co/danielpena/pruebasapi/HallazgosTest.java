package co.danielpena.pruebasapi;

import static co.danielpena.pruebasapi.soporte.ClientePicoPlaca.consultar;
import static co.danielpena.pruebasapi.soporte.ClientePicoPlaca.exito;
import static co.danielpena.pruebasapi.soporte.ClientePicoPlaca.problema;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import co.danielpena.pruebasapi.soporte.PruebaDeApi;

/**
 * Defectos conocidos, documentados en HALLAZGOS.md. Estas pruebas describen lo que la API hace HOY, no lo que
 * debería hacer. Cuando se corrija un defecto, la suya fallará: hay que cambiarla por el comportamiento correcto.
 */
@PruebaDeApi
@Tag("defecto-conocido")
@DisplayName("Defectos conocidos")
class HallazgosTest {

    @Test
    @DisplayName("H-01: ignora la zona horaria y responde para otro momento")
    void ignoraElDesfaseHorario() {
        // 02:30 UTC del 23 son las 21:30 del 22 en Bogotá, pero la API evalúa el 23.
        consultar("bogota", "ABC126", "2026-12-23T02:30:00Z").then().spec(exito())
                .body("fechaHora", equalTo("2026-12-23T02:30:00"))
                .body("diaSemana", equalTo("miércoles"));
    }

    @Test
    @DisplayName("H-02: rechaza el último día del rango válido")
    void rechazaElFinalDelRango() {
        consultar("bogota", "ABC126", "2200-12-31T07:00:00").then()
                .spec(problema(400, "Dato inválido"))
                .body("detail", containsString("entre 1984 y 2200"));
    }

    @ParameterizedTest(name = "{0} {1} devuelve {2}")
    @CsvSource({"POST, /pico-placa, 405", "GET, /no-existe, 404"})
    @DisplayName("H-03: los errores del framework no usan problem+json")
    void erroresSinFormatoComun(String metodo, String ruta, int estado) {
        given().request(metodo, ruta).then()
                .statusCode(estado)
                .contentType("application/json")
                .body("error", equalTo(estado == 405 ? "Method Not Allowed" : "Not Found"));
    }
}
