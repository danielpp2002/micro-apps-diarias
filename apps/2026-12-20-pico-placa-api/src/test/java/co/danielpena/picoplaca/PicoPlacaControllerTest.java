package co.danielpena.picoplaca;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.ZonedDateTime;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.test.web.servlet.MockMvc;

import co.danielpena.picoplaca.config.RelojConfig;

@SpringBootTest
@AutoConfigureMockMvc
class PicoPlacaControllerTest {

    /** "Ahora" en las pruebas: martes 22 de diciembre de 2026, 7:15 a. m. en Bogotá. */
    @TestConfiguration
    static class RelojFijo {
        @Bean
        @Primary
        Clock relojFijo() {
            return Clock.fixed(ZonedDateTime.of(2026, 12, 22, 7, 15, 0, 0, RelojConfig.ZONA_COLOMBIA).toInstant(),
                    RelojConfig.ZONA_COLOMBIA);
        }
    }

    @Autowired
    private MockMvc mvc;

    @Test
    void listaLasCiudadesConfiguradasEnApplicationYml() throws Exception {
        mvc.perform(get("/api/ciudades"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].id").value("bogota"))
                .andExpect(jsonPath("$[0].tiposVehiculo[0]").value("CARRO"))
                .andExpect(jsonPath("$[1].tiposVehiculo", hasSize(2)));
    }

    @Test
    void sinFechaHoraUsaLaHoraActualDeColombia() throws Exception {
        mvc.perform(get("/api/pico-placa").param("ciudad", "bogota").param("placa", "ABC126"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fechaHora").value("2026-12-22T07:15:00"))
                .andExpect(jsonPath("$.restriccionHoy").value(true))
                .andExpect(jsonPath("$.puedeCircular").value(false));
    }

    @Test
    void consultaConFechaHoraExplicita() throws Exception {
        mvc.perform(get("/api/pico-placa").param("ciudad", "bogota").param("placa", "ABC126")
                        .param("fechaHora", "2026-12-22T21:30:00"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.puedeCircular").value(true))
                .andExpect(jsonPath("$.proximaRestriccion").value("2026-12-24"));
    }

    @Test
    void laMotoDeVillaEjemploSeEvaluaPorSuPrimerDigito() throws Exception {
        mvc.perform(get("/api/pico-placa").param("ciudad", "villa-ejemplo").param("placa", "XYZ39K")
                        .param("fechaHora", "2026-12-22T10:00:00"))
                .andExpect(jsonPath("$.tipoVehiculo").value("MOTO"))
                .andExpect(jsonPath("$.digitoEvaluado").value(3))
                .andExpect(jsonPath("$.puedeCircular").value(false));
    }

    @Test
    void calendarioDelMes() throws Exception {
        mvc.perform(get("/api/pico-placa/calendario").param("ciudad", "bogota").param("placa", "ABC126")
                        .param("mes", "2026-12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(10)))
                .andExpect(jsonPath("$[0].fecha").value("2026-12-02"));
    }

    @Test
    void festivosDelAnio() throws Exception {
        mvc.perform(get("/api/festivos/2026"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(18)))
                .andExpect(jsonPath("$[17].nombre").value("Navidad"));
    }

    @Test
    void ciudadDesconocidaDevuelve404() throws Exception {
        mvc.perform(get("/api/pico-placa").param("ciudad", "gotham").param("placa", "ABC123"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.title").value("Ciudad no encontrada"));
    }

    @Test
    void placaInvalidaDevuelve400() throws Exception {
        mvc.perform(get("/api/pico-placa").param("ciudad", "bogota").param("placa", "123"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail", containsString("formato colombiano")));
    }

    @Test
    void faltaUnParametroDevuelve400() throws Exception {
        mvc.perform(get("/api/pico-placa").param("ciudad", "bogota"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("El parámetro 'placa' es obligatorio"));
    }

    @Test
    void fechaMalFormadaDevuelve400() throws Exception {
        mvc.perform(get("/api/pico-placa").param("ciudad", "bogota").param("placa", "ABC123")
                        .param("fechaHora", "mañana"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.title").value("Formato inválido"));
    }

    @Test
    void sirveLaPaginaWeb() throws Exception {
        mvc.perform(get("/index.html"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("¿Tengo pico y placa?")));
    }
}
