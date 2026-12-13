package co.danielpena.validador;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class ValidadorControllerTest {

    @Autowired
    private MockMvc mvc;

    @Test
    void validaNitPorGet() throws Exception {
        mvc.perform(get("/api/validar/nit/890903938-8"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valido").value(true))
                .andExpect(jsonPath("$.detalles.digitoVerificacion").value(8));
    }

    @Test
    void devuelveMensajeCuandoLaPlacaNoSirve() throws Exception {
        mvc.perform(get("/api/validar/placa/1234"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valido").value(false))
                .andExpect(jsonPath("$.mensaje").exists());
    }

    @Test
    void validaUnLoteDeDatos() throws Exception {
        String body = """
                {"nit": "899999068-1", "celular": "3001234567", "otro": "x"}
                """;
        mvc.perform(post("/api/validar/lote").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].valido").value(true))
                .andExpect(jsonPath("$[1].valido").value(true))
                .andExpect(jsonPath("$[2].valido").value(false));
    }

    @Test
    void sirveLaPaginaDeInicio() throws Exception {
        mvc.perform(get("/index.html")).andExpect(status().isOk());
    }
}
