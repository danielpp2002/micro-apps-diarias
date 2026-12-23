package co.danielpena.pruebasapi;

import static co.danielpena.pruebasapi.soporte.ClientePicoPlaca.consultar;
import static co.danielpena.pruebasapi.soporte.ClientePicoPlaca.exito;
import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.equalTo;

import java.time.LocalDateTime;
import java.time.ZoneId;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvFileSource;
import org.junit.jupiter.params.provider.ValueSource;

import co.danielpena.pruebasapi.soporte.PruebaDeApi;

@PruebaDeApi
@DisplayName("Consulta de pico y placa")
class ConsultaTest {

    private static final ZoneId COLOMBIA = ZoneId.of("America/Bogota");

    @ParameterizedTest(name = "{0}")
    @CsvFileSource(resources = "/datos/consultas.csv", numLinesToSkip = 1)
    void respondeLoEsperado(String caso, String ciudad, String placa, String fechaHora,
            boolean restriccionHoy, boolean puedeCircular, String proximaRestriccion) {
        consultar(ciudad, placa, fechaHora).then().spec(exito())
                .body("restriccionHoy", equalTo(restriccionHoy))
                .body("puedeCircular", equalTo(puedeCircular))
                .body("proximaRestriccion", equalTo(proximaRestriccion));
    }

    @ParameterizedTest(name = "\"{0}\"")
    @ValueSource(strings = {"ABC126", "abc126", "ABC-126", "abc 126", " ABC126 "})
    void laPlacaSeNormaliza(String escrita) {
        consultar("bogota", escrita, "2026-12-22T07:00:00").then().spec(exito())
                .body("placa", equalTo("ABC126"))
                .body("puedeCircular", equalTo(false));
    }

    @Test
    void lasTildesLleganBienCodificadas() {
        consultar("bogota", "ABC126", "2026-12-23T07:00:00").then().spec(exito())
                .body("ciudad", equalTo("Bogotá"))
                .body("diaSemana", equalTo("miércoles"));
    }

    @Test
    void sinFechaUsaLaHoraDeColombia() {
        LocalDateTime antes = LocalDateTime.now(COLOMBIA);
        String fechaHora = given()
                .queryParam("ciudad", "bogota").queryParam("placa", "ABC126")
                .get("/pico-placa")
                .then().spec(exito()).extract().path("fechaHora");

        // Margen de un minuto por si la API corre en otra máquina (-Dapi.url) con el reloj algo corrido.
        assertThat(LocalDateTime.parse(fechaHora))
                .isBetween(antes.minusMinutes(1), LocalDateTime.now(COLOMBIA).plusMinutes(1));
    }
}
