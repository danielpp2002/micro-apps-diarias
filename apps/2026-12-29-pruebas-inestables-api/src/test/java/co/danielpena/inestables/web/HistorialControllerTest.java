package co.danielpena.inestables.web;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class HistorialControllerTest {

    @Autowired
    private MockMvc mvc;

    /** Un proyecto por prueba: así comparten la base sin estorbarse. */
    private final String proyecto = "p-" + UUID.randomUUID();

    @Test
    void registraYDetectaLaPruebaInestable() throws Exception {
        enviar("abcdef1", "main", "1", "2026-12-01T08:00:00-05:00", reporte(false)).andExpect(status().isCreated())
                .andExpect(header().string("Location", "/api/proyectos/" + proyecto + "/informe?rama=main"))
                .andExpect(jsonPath("$.pruebas").value(1)).andExpect(jsonPath("$.fallidas").value(0));
        enviar("ABCDEF1", "main", "2", "2026-12-02T08:00:00-05:00", reporte(true)).andExpect(status().isCreated());
        informe("").andExpect(status().isOk())
                .andExpect(jsonPath("$.resumen.inestables").value(1))
                .andExpect(jsonPath("$.ejecuciones[0].fecha").value("2026-12-01T13:00:00Z"))
                .andExpect(jsonPath("$.pruebas[0].nombre").value("paga"))
                .andExpect(jsonPath("$.pruebas[0].historial").value("PF"))
                .andExpect(jsonPath("$.pruebas[0].ultimoError").value("timeout"));
    }

    @Test
    void ordenaPorFechaAunqueLleguenDesordenadas() throws Exception {
        enviar("bbbbbbb", "main", null, "2026-12-02T08:00:00Z", reporte(true));
        enviar("aaaaaaa", "main", null, "2026-12-01T08:00:00Z", reporte(false));
        informe("").andExpect(jsonPath("$.pruebas[0].historial").value("PF"))
                .andExpect(jsonPath("$.pruebas[0].diagnostico").value("ROTA"));
        informe("?ventana=1").andExpect(jsonPath("$.pruebas[0].historial").value("F"));
    }

    @Test
    void cadaRamaTieneSuHistorial() throws Exception {
        enviar("aaaaaaa", "main", null, null, reporte(false));
        enviar("aaaaaaa", "feature/pagos", null, null, reporte(true));
        informe("").andExpect(jsonPath("$.pruebas", hasSize(0)));
        informe("?rama=feature/pagos").andExpect(jsonPath("$.pruebas", hasSize(1)));
        mvc.perform(get("/api/proyectos"))
                .andExpect(jsonPath("$[?(@.proyecto=='" + proyecto + "')].rama",
                        org.hamcrest.Matchers.contains("feature/pagos", "main")));
    }

    @Test
    void noRegistraDosVecesLaMismaEjecucion() throws Exception {
        enviar("aaaaaaa", "main", "run-7", null, reporte(false)).andExpect(status().isCreated());
        enviar("aaaaaaa", "main", "run-7", null, reporte(true)).andExpect(status().isConflict())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.detail").value(containsString("run-7")));
        informe("").andExpect(jsonPath("$.resumen.ejecuciones").value(1));
    }

    @Test
    void entregaElInformeEnMarkdown() throws Exception {
        enviar("abcdef1", "main", null, null, reporte(true));
        mvc.perform(get("/api/proyectos/" + proyecto + "/informe.md")).andExpect(status().isOk())
                .andExpect(content().contentType("text/markdown;charset=UTF-8"))
                .andExpect(content().string(containsString("Falla desde abcdef1")));
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
            "xyz     | main | 2026-12-01T08:00:00Z | commit: debe ser un SHA",
            "abcdef1 | ' '  | 2026-12-01T08:00:00Z | rama: debe tener",
            "abcdef1 | main | 01/12/2026           | fecha: usa el formato",
    })
    void indicaElDatoInvalido(String commit, String rama, String fecha, String error) throws Exception {
        enviar(commit, rama, null, fecha, reporte(false)).andExpect(status().isBadRequest())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.detail").value(containsString(error)));
    }

    @Test
    void explicaLoQueFaltaEnElEnvio() throws Exception {
        String ruta = "/api/proyectos/" + proyecto + "/ejecuciones";
        mvc.perform(multipart(ruta).param("commit", "abcdef1")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("archivos: es obligatorio"));
        mvc.perform(multipart(ruta).file(reporte(false))).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("commit: es obligatorio"));
        mvc.perform(post(ruta).param("commit", "abcdef1")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("archivos")));
        enviar("abcdef1", "main", null, null, new MockMultipartFile("archivos", "r.xml", null, "<a".getBytes()))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.title").value("Reporte inválido"));
    }

    @Test
    void validaLaConsulta() throws Exception {
        informe("").andExpect(status().isNotFound()).andExpect(jsonPath("$.title").value("Sin historial"));
        informe("?ventana=101").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("ventana: debe estar entre 1 y 100"));
        informe("?ventana=muchas").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("ventana: el valor no es válido"));
    }

    @Test
    void sirveLaPaginaWeb() throws Exception {
        mvc.perform(get("/index.html")).andExpect(status().isOk())
                .andExpect(content().string(containsString("Pruebas inestables")));
    }

    private ResultActions informe(String consulta) throws Exception {
        return mvc.perform(get("/api/proyectos/" + proyecto + "/informe" + consulta));
    }

    private ResultActions enviar(String commit, String rama, String identificador, String fecha,
                                 MockMultipartFile archivo) throws Exception {
        MockMultipartHttpServletRequestBuilder pedido = multipart("/api/proyectos/" + proyecto + "/ejecuciones");
        pedido.file(archivo).param("commit", commit).param("rama", rama);
        if (identificador != null) {
            pedido.param("identificador", identificador);
        }
        if (fecha != null) {
            pedido.param("fecha", fecha);
        }
        return mvc.perform(pedido);
    }

    private static MockMultipartFile reporte(boolean falla) {
        String xml = "<testsuite name='PagoTest'><testcase name='paga' classname='PagoTest' time='0.1'>"
                + (falla ? "<failure message='timeout'/>" : "") + "</testcase></testsuite>";
        return new MockMultipartFile("archivos", "TEST-PagoTest.xml", "text/xml", xml.getBytes(StandardCharsets.UTF_8));
    }
}
