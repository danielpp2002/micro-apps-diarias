package co.danielpena.parqueadero.api;

import co.danielpena.parqueadero.runt.ConsultaRuntException;
import co.danielpena.parqueadero.runt.DatosRunt;
import co.danielpena.parqueadero.runt.ProveedorRunt;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Con un proveedor configurado, la solicitud del celular se verifica sola contra el RUNT. */
@SpringBootTest(properties = {"app.datos-demo=false", "spring.datasource.url=jdbc:h2:mem:${random.uuid}"})
@AutoConfigureMockMvc
class ConsultaAutomaticaApiTest {

    static final AtomicInteger LLAMADAS = new AtomicInteger();

    @TestConfiguration
    static class ProveedorFalso {
        @Bean
        @Primary
        ProveedorRunt runtDePrueba() {
            return new ProveedorRunt() {
                public boolean habilitado() { return true; }
                public String nombre() { return "falso"; }
                public DatosRunt consultar(String placa, String tipo, String doc) {
                    LLAMADAS.incrementAndGet();
                    if (!doc.equals("1012345678")) {
                        throw new ConsultaRuntException("La cédula no corresponde al propietario actual del vehículo", true);
                    }
                    return new DatosRunt("RENAULT", "LOGAN", 2019, "BLANCO", "Particular", "AUTOMOVIL", "ACTIVO",
                            LocalDate.now().plusMonths(4), LocalDate.now().plusMonths(8));
                }
            };
        }
    }

    @Autowired
    MockMvc mvc;

    @Test
    void solicitudDelCelularQuedaVerificadaYNoRepiteLaConsulta() throws Exception {
        mvc.perform(get("/api/autoservicio/config")).andExpect(jsonPath("$.consultaAutomatica").value(true));

        mvc.perform(post("/api/autoservicio/solicitudes").contentType(MediaType.APPLICATION_JSON).content("""
                        {"placa":"RST789","cedula":"1012345678","nombre":"Luis Pérez","autorizaTratamientoDatos":true}
                        """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.estado").value("VERIFICADA"));
        mvc.perform(get("/api/vehiculos/RST789"))
                .andExpect(jsonPath("$.vehiculo.marca").value("RENAULT"))
                .andExpect(jsonPath("$.vehiculo.propietarioNombre").value("Luis Pérez"));
        int antes = LLAMADAS.get();

        mvc.perform(post("/api/vehiculos/RST789/consulta-runt").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"documento\":\"1012345678\",\"autorizaTratamientoDatos\":true}"))
                .andExpect(status().isOk());
        assertThat(LLAMADAS.get()).as("usa el resultado reciente sin gastar otra consulta").isEqualTo(antes);
    }

    @Test
    void cedulaQueNoEsDelPropietarioEs400() throws Exception {
        mvc.perform(post("/api/autoservicio/solicitudes").contentType(MediaType.APPLICATION_JSON).content("""
                        {"placa":"UVW321","cedula":"99999999","nombre":"Otra Persona","autorizaTratamientoDatos":true}
                        """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("La cédula no corresponde al propietario actual del vehículo"));
    }
}
