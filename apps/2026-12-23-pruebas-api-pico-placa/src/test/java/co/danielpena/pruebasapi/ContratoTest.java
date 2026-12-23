package co.danielpena.pruebasapi;

import static co.danielpena.pruebasapi.soporte.ClientePicoPlaca.calendario;
import static co.danielpena.pruebasapi.soporte.ClientePicoPlaca.ciudades;
import static co.danielpena.pruebasapi.soporte.ClientePicoPlaca.consultar;
import static co.danielpena.pruebasapi.soporte.ClientePicoPlaca.exito;
import static co.danielpena.pruebasapi.soporte.ClientePicoPlaca.festivos;
import static io.restassured.module.jsv.JsonSchemaValidator.matchesJsonSchemaInClasspath;
import static org.hamcrest.Matchers.hasItems;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import co.danielpena.pruebasapi.soporte.PruebaDeApi;

/** La forma de las respuestas. Los esquemas no aceptan campos de más: agregar o quitar uno es una decisión. */
@PruebaDeApi
@Tag("humo")
@DisplayName("Contrato JSON")
class ContratoTest {

    @Test
    void ciudadesCumpleElEsquema() {
        ciudades().then().spec(exito())
                .body(matchesJsonSchemaInClasspath("esquemas/ciudades.json"))
                .body("id", hasItems("bogota", "villa-ejemplo"));
    }

    @ParameterizedTest(name = "{0}: {1} en {2}")
    @CsvSource({
        "carro restringido,          ABC126, bogota,        2026-12-22T07:00:00",
        "carro libre,                ABC121, bogota,        2026-12-22T07:00:00",
        "festivo con nombre,         ABC125, bogota,        2026-12-25T07:00:00",
        "moto con dígito inicial,    XYZ39K, villa-ejemplo, 2026-12-22T10:00:00",
        "moto sin regla ni próxima,  ABC16D, bogota,        2026-12-22T10:00:00"
    })
    void consultaCumpleElEsquema(String caso, String placa, String ciudad, String fechaHora) {
        consultar(ciudad, placa, fechaHora).then().spec(exito())
                .body(matchesJsonSchemaInClasspath("esquemas/consulta.json"));
    }

    @Test
    void calendarioCumpleElEsquema() {
        calendario("bogota", "ABC126", "2026-12").then().spec(exito())
                .body(matchesJsonSchemaInClasspath("esquemas/calendario.json"));
    }

    @Test
    void festivosCumpleElEsquema() {
        festivos(2026).then().spec(exito())
                .body(matchesJsonSchemaInClasspath("esquemas/festivos.json"));
    }
}
