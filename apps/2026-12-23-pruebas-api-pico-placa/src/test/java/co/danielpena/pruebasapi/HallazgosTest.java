package co.danielpena.pruebasapi;

import static co.danielpena.pruebasapi.soporte.ClientePicoPlaca.consultar;
import static co.danielpena.pruebasapi.soporte.ClientePicoPlaca.exito;
import static co.danielpena.pruebasapi.soporte.ClientePicoPlaca.problema;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.nullValue;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import co.danielpena.pruebasapi.soporte.PruebaDeApi;

/** Pruebas de regresión de los defectos de HALLAZGOS.md: ya están corregidos y no deben volver. */
@PruebaDeApi
@Tag("regresion")
@DisplayName("Regresión de defectos corregidos")
class HallazgosTest {

    @ParameterizedTest(name = "{0}")
    @ValueSource(strings = {"2026-12-23T02:30:00Z", "2026-12-23T03:30:00+01:00", "2026-12-22T21:30:00-05:00"})
    @DisplayName("H-01: convierte la zona horaria a la hora de Colombia")
    void convierteLaZonaHoraria(String mismoInstante) {
        consultar("bogota", "ABC126", mismoInstante).then().spec(exito())
                .body("fechaHora", equalTo("2026-12-22T21:30:00"))
                .body("diaSemana", equalTo("martes"))
                .body("restriccionHoy", equalTo(true));
    }

    @Test
    @DisplayName("H-02: acepta el último día del rango válido")
    void aceptaElFinalDelRango() {
        consultar("bogota", "ABC126", "2200-12-31T07:00:00").then().spec(exito())
                .body("proximaRestriccion", nullValue());
    }

    @ParameterizedTest(name = "{0} {1} devuelve {2}")
    @CsvSource({"POST, /pico-placa, 405, Método no permitido", "GET, /no-existe, 404, Ruta no encontrada"})
    @DisplayName("H-03: los errores del framework también usan problem+json")
    void erroresConFormatoComun(String metodo, String ruta, int estado, String titulo) {
        given().request(metodo, ruta).then().spec(problema(estado, titulo));
    }
}
