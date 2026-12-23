package co.danielpena.pruebasapi.soporte;

import static io.restassured.RestAssured.given;
import static io.restassured.module.jsv.JsonSchemaValidator.matchesJsonSchemaInClasspath;
import static org.hamcrest.Matchers.equalTo;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.List;

import io.restassured.builder.ResponseSpecBuilder;
import io.restassured.http.ContentType;
import io.restassured.response.Response;
import io.restassured.specification.ResponseSpecification;

/** Las llamadas a la API en un solo lugar: si cambia una ruta, se cambia aquí y no en cada prueba. */
public final class ClientePicoPlaca {

    private ClientePicoPlaca() {
    }

    public static Response ciudades() {
        return given().get("/ciudades");
    }

    public static Response consultar(String ciudad, String placa, Object fechaHora) {
        return given()
                .queryParam("ciudad", ciudad)
                .queryParam("placa", placa)
                .queryParam("fechaHora", fechaHora.toString())
                .get("/pico-placa");
    }

    public static Response calendario(String ciudad, String placa, Object mes) {
        return given()
                .queryParam("ciudad", ciudad)
                .queryParam("placa", placa)
                .queryParam("mes", mes.toString())
                .get("/pico-placa/calendario");
    }

    public static Response festivos(Object anio) {
        return given().get("/festivos/{anio}", anio);
    }

    /** ¿Tiene restricción ese día? Se pregunta a mediodía, pero la respuesta es de todo el día. */
    public static boolean restringidoEl(String ciudad, String placa, LocalDate dia) {
        LocalDateTime mediodia = dia.atTime(12, 0);
        return consultar(ciudad, placa, mediodia).then().spec(exito()).extract().path("restriccionHoy");
    }

    public static List<LocalDate> diasDelCalendario(String ciudad, String placa, YearMonth mes) {
        List<String> fechas = calendario(ciudad, placa, mes).then().spec(exito()).extract().path("fecha");
        return fechas.stream().map(LocalDate::parse).toList();
    }

    public static ResponseSpecification exito() {
        return new ResponseSpecBuilder().expectStatusCode(200).expectContentType(ContentType.JSON).build();
    }

    /** Todos los errores de negocio comparten formato: RFC 7807, con el estado repetido en el cuerpo. */
    public static ResponseSpecification problema(int estado, String titulo) {
        return new ResponseSpecBuilder()
                .expectStatusCode(estado)
                .expectContentType("application/problem+json")
                .expectBody(matchesJsonSchemaInClasspath("esquemas/problema.json"))
                .expectBody("status", equalTo(estado))
                .expectBody("title", equalTo(titulo))
                .build();
    }
}
