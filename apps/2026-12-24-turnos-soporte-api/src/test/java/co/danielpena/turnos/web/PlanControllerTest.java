package co.danielpena.turnos.web;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
class PlanControllerTest {

    private static final String MINIMA = """
            {"equipo":"Soporte","inicio":"2026-12-24","fin":"2026-12-27",
             "personas":[{"nombre":"Ana"},{"nombre":"Luis"}]}""";

    @Autowired
    private MockMvc mvc;

    @Test
    void planificaConLosValoresPorDefecto() throws Exception {
        enviar("/api/planes", MINIMA)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.horaCambio").value(containsString("08:00")))
                .andExpect(jsonPath("$.guardias", hasSize(4)))
                .andExpect(jsonPath("$.guardias[1].fecha").value("2026-12-25"))
                .andExpect(jsonPath("$.guardias[1].festivo").value("Navidad"))
                .andExpect(jsonPath("$.guardias[1].puntos").value(3))
                .andExpect(jsonPath("$.resumen[0].persona").value("Ana"))
                .andExpect(jsonPath("$.diasSinCubrir", hasSize(0)));
    }

    @Test
    void aceptaPuntosPropios() throws Exception {
        enviar("/api/planes", MINIMA.replace("\"personas\"", "\"puntos\":{\"domingoFestivo\":5},\"personas\""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.guardias[0].puntos").value(1))
                .andExpect(jsonPath("$.guardias[1].puntos").value(5));
    }

    @Test
    void descargaElCalendario() throws Exception {
        enviar("/api/planes/ical?persona=Ana", MINIMA)
                .andExpect(status().isOk())
                .andExpect(content().contentType("text/calendar;charset=UTF-8"))
                .andExpect(header().string("Content-Disposition", containsString("guardias.ics")))
                .andExpect(content().string(containsString("Guardia de soporte: Ana")));
    }

    @Test
    void exportarUnaPersonaDesconocidaEsUnError400() throws Exception {
        enviar("/api/planes/ical?persona=Pedro", MINIMA)
                .andExpect(status().isBadRequest())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.detail").value("La persona 'Pedro' no está en el plan"));
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', quoteCharacter = '`', value = {
            "\"equipo\":\"Soporte\"  | \"equipo\":\" \"                    | equipo: es obligatorio",
            "\"inicio\":\"2026-12-24\" | \"inicio\":null                   | inicio: es obligatorio",
            "\"equipo\":\"Soporte\"  | \"equipo\":\"S\",\"descansoDias\":4 | descansoDias: debe estar entre 0 y 3",
            "\"equipo\":\"Soporte\"  | \"equipo\":\"S\",\"puntos\":{\"habil\":0} | puntos.habil: debe estar entre 1 y 10",
            "{\"nombre\":\"Ana\"}    | {\"nombre\":\"\"}                   | personas[0].nombre: es obligatorio",
            "{\"nombre\":\"Ana\"}    | {\"nombre\":\"Ana\",\"ausencias\":[{\"desde\":\"2026-12-24\"}]} | personas[0].ausencias[0].hasta: es obligatorio",
            "{\"nombre\":\"Ana\"}    | null                                | personas[0]: no puede ser nula",
    })
    void indicaElCampoInvalido(String original, String cambio, String error) throws Exception {
        enviar("/api/planes", MINIMA.replace(original, cambio))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.title").value("Datos inválidos"))
                .andExpect(jsonPath("$.errores", hasItem(error)));
    }

    @Test
    void unaFechaMalEscritaEsUnError400() throws Exception {
        enviar("/api/planes", MINIMA.replace("2026-12-24", "24/12/2026"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("AAAA-MM-DD")));
    }

    @Test
    void sirveLaPaginaWeb() throws Exception {
        mvc.perform(get("/index.html")).andExpect(status().isOk())
                .andExpect(content().string(containsString("Turnos de soporte")));
    }

    private ResultActions enviar(String ruta, String cuerpo) throws Exception {
        return mvc.perform(post(ruta).contentType(MediaType.APPLICATION_JSON).content(cuerpo));
    }
}
