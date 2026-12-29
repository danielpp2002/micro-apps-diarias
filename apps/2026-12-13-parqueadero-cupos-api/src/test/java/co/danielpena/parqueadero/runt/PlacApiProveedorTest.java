package co.danielpena.parqueadero.runt;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class PlacApiProveedorTest {

    private MockRestServiceServer servidor;
    private PlacApiProveedor proveedor;

    @BeforeEach
    void preparar() {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://placapi.test/api").defaultHeader("x-api-key", "k");
        servidor = MockRestServiceServer.bindTo(builder).build();
        proveedor = new PlacApiProveedor(builder.build());
    }

    @Test
    void enviaPlacaYDocumentoYConvierteLaRespuesta() {
        servidor.expect(requestTo("https://placapi.test/api/consulta"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("x-api-key", "k"))
                .andExpect(content().json("{\"placa\":\"KLM482\",\"docType\":\"CC\",\"docNumber\":\"52111222\"}"))
                .andRespond(withSuccess("""
                        {"data":{
                          "informacionGeneral":{"marca":"MAZDA","linea":"2","modelo":"2021","color":"GRIS",
                            "tipoServicio":"Particular","claseVehiculo":"AUTOMOVIL","estadoDelVehiculo":"ACTIVO"},
                          "soat":[{"fechaVencimiento":"10/05/2026"},{"fechaVencimiento":"10/05/2027"}],
                          "tecnoMecanica":[{"fechaVencimiento":"20/03/2027"}]},
                         "mode":"live"}
                        """, MediaType.APPLICATION_JSON));

        DatosRunt d = proveedor.consultar("KLM482", "CC", "52111222");

        assertThat(d.marca()).isEqualTo("MAZDA");
        assertThat(d.modelo()).isEqualTo(2021);
        assertThat(d.soatVence()).isEqualTo(LocalDate.of(2027, 5, 10));
        assertThat(d.tecnomecanicaVence()).isEqualTo(LocalDate.of(2027, 3, 20));
        servidor.verify();
    }

    @Test
    void propietarioQueNoCoincideEsCulpaDelUsuario() {
        servidor.expect(requestTo("https://placapi.test/api/consulta"))
                .andRespond(withStatus(HttpStatus.NOT_FOUND).contentType(MediaType.APPLICATION_JSON)
                        .body("{\"error\":\"propietario_no_coincide\"}"));

        assertThatThrownBy(() -> proveedor.consultar("KLM482", "CC", "1"))
                .isInstanceOfSatisfying(ConsultaRuntException.class, e -> {
                    assertThat(e.isCulpaDelUsuario()).isTrue();
                    assertThat(e.getMessage()).contains("no corresponde al propietario");
                });
    }

    @Test
    void sinCreditosNoEsCulpaDelUsuario() {
        servidor.expect(requestTo("https://placapi.test/api/consulta")).andRespond(withStatus(HttpStatus.PAYMENT_REQUIRED));

        assertThatThrownBy(() -> proveedor.consultar("KLM482", "CC", "1"))
                .isInstanceOfSatisfying(ConsultaRuntException.class, e -> assertThat(e.isCulpaDelUsuario()).isFalse())
                .hasMessageContaining("créditos");
    }
}
