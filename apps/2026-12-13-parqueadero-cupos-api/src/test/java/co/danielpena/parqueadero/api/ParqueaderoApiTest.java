package co.danielpena.parqueadero.api;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {"app.datos-demo=false", "spring.datasource.url=jdbc:h2:mem:${random.uuid}", "spring.main.allow-bean-definition-overriding=true"})
@AutoConfigureMockMvc
@DirtiesContext(classMode = DirtiesContext.ClassMode.BEFORE_EACH_TEST_METHOD)
class ParqueaderoApiTest {

    @TestConfiguration
    static class RelojFijo {
        @Bean
        @Primary
        Clock relojDePrueba() {
            return Clock.fixed(Instant.parse("2026-12-13T14:00:00Z"), ZoneId.of("America/Bogota"));
        }
    }

    @Autowired
    MockMvc mvc;

    private void registrar(String placa, String soat) throws Exception {
        mvc.perform(put("/api/vehiculos/" + placa).contentType(MediaType.APPLICATION_JSON).content("""
                {"placa":"%s","marca":"Mazda","propietarioNombre":"Ana","propietarioDocumento":"123",
                 "soatVence":"%s","autorizaTratamientoDatos":true,"verificadoEnRunt":"2026-12-12"}
                """.formatted(placa, soat))).andExpect(status().isOk());
    }

    private void solicitar(String placa, String extra) throws Exception {
        mvc.perform(post("/api/solicitudes").contentType(MediaType.APPLICATION_JSON).content("""
                {"placa":"%s","solicitanteNombre":"Persona %s","solicitanteDocumento":"1"%s}
                """.formatted(placa, placa, extra))).andExpect(status().isCreated());
    }

    @Test
    void consultaPlacaNoRegistradaDevuelveEnlacesOficiales() throws Exception {
        mvc.perform(get("/api/vehiculos/abc-123"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.placa").value("ABC123"))
                .andExpect(jsonPath("$.tipo").value("CARRO"))
                .andExpect(jsonPath("$.registrado").value(false))
                .andExpect(jsonPath("$.consultaRunt").value(org.hamcrest.Matchers.startsWith("https://portalpublico.runt.gov.co")));
    }

    @Test
    void placaInvalidaEs400() throws Exception {
        mvc.perform(get("/api/vehiculos/12AB"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").exists());
    }

    @Test
    void registraVehiculoYAvisaSoatPorVencer() throws Exception {
        registrar("KLM482", "2026-12-30");
        mvc.perform(get("/api/vehiculos/KLM482"))
                .andExpect(jsonPath("$.registrado").value(true))
                .andExpect(jsonPath("$.vehiculo.marca").value("Mazda"))
                .andExpect(jsonPath("$.alertas", contains("SOAT vence pronto: 2026-12-30")));
    }

    @Test
    void noGuardaDatosDelPropietarioSinAutorizacion() throws Exception {
        mvc.perform(put("/api/vehiculos/KLM482").contentType(MediaType.APPLICATION_JSON).content("""
                {"placa":"KLM482","propietarioNombre":"Ana","autorizaTratamientoDatos":false}
                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value(org.hamcrest.Matchers.containsString("Ley 1581")));
    }

    @Test
    void solicitudSinNombreEs400() throws Exception {
        mvc.perform(post("/api/solicitudes").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"placa\":\"KLM482\",\"solicitanteDocumento\":\"1\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void creaCuposEnLoteSinRepetirCodigos() throws Exception {
        mvc.perform(post("/api/cupos/lote").contentType(MediaType.APPLICATION_JSON)
                .content("{\"carros\":2,\"motos\":1,\"preferencialesCarro\":1}")).andExpect(status().isCreated());
        mvc.perform(post("/api/cupos/lote").contentType(MediaType.APPLICATION_JSON)
                .content("{\"carros\":1,\"motos\":0,\"preferencialesCarro\":0}")).andExpect(status().isCreated());
        mvc.perform(get("/api/cupos"))
                .andExpect(jsonPath("$[*].codigo", contains("C-01", "C-02", "C-03", "M-01", "P-01")));
    }

    @Test
    void cupoDuplicadoEs400() throws Exception {
        String cupo = "{\"codigo\":\"a-1\",\"tipo\":\"CARRO\"}";
        mvc.perform(post("/api/cupos").contentType(MediaType.APPLICATION_JSON).content(cupo)).andExpect(status().isCreated());
        mvc.perform(post("/api/cupos").contentType(MediaType.APPLICATION_JSON).content(cupo)).andExpect(status().isBadRequest());
    }

    @Test
    void flujoCompletoDeAsignacion() throws Exception {
        mvc.perform(post("/api/cupos/lote").contentType(MediaType.APPLICATION_JSON)
                .content("{\"carros\":1,\"motos\":0,\"preferencialesCarro\":1}")).andExpect(status().isCreated());
        registrar("AAA111", "2027-06-01");
        registrar("BBB222", "2027-06-01");
        registrar("CCC333", "2027-06-01");
        registrar("DDD444", "2026-12-01");
        solicitar("AAA111", ",\"jornadaCompleta\":true");
        solicitar("BBB222", ",\"discapacidad\":true");
        solicitar("CCC333", "");
        solicitar("DDD444", ",\"jornadaCompleta\":true");

        mvc.perform(get("/api/solicitudes"))
                .andExpect(jsonPath("$[0].placa").value("BBB222"))
                .andExpect(jsonPath("$[0].puntaje").value(100));

        mvc.perform(post("/api/asignaciones"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.asignados", hasSize(2)))
                .andExpect(jsonPath("$.asignados[?(@.cupo=='P-01')].placa", contains("BBB222")))
                .andExpect(jsonPath("$.asignados[?(@.cupo=='C-01')].placa", contains("AAA111")))
                .andExpect(jsonPath("$.listaEspera[0].placa").value("CCC333"))
                .andExpect(jsonPath("$.noElegibles[0].razon").value("SOAT vencido desde 2026-12-01"));

        mvc.perform(get("/api/asignaciones/ultima"))
                .andExpect(jsonPath("$.asignados[*].placa", hasItem("AAA111")));
    }

    @Test
    void sinAsignacionPreviaEs404YEliminarInexistenteEs404() throws Exception {
        mvc.perform(get("/api/asignaciones/ultima")).andExpect(status().isNotFound());
        mvc.perform(delete("/api/solicitudes/999")).andExpect(status().isNotFound());
    }

    private static final String PEDIR = """
            {"placa":"%s","cedula":"%s","nombre":"Luis Pérez","autorizaTratamientoDatos":%s,
             "soatVence":"2027-05-01","jornadaCompleta":true,"ocupantes":2}
            """;

    @Test
    void autoservicioQuedaPendienteHastaQueElEncargadoVerifica() throws Exception {
        mvc.perform(post("/api/cupos").contentType(MediaType.APPLICATION_JSON)
                .content("{\"codigo\":\"C-01\",\"tipo\":\"CARRO\"}")).andExpect(status().isCreated());

        mvc.perform(post("/api/autoservicio/solicitudes").contentType(MediaType.APPLICATION_JSON)
                        .content(PEDIR.formatted("efg-456", "1012345678", true)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.placa").value("EFG456"))
                .andExpect(jsonPath("$.estado").value("PENDIENTE_VERIFICACION"))
                .andExpect(jsonPath("$.puntaje").value(50));

        mvc.perform(get("/api/vehiculos/pendientes")).andExpect(jsonPath("$[*].placa", contains("EFG456")));
        mvc.perform(post("/api/asignaciones"))
                .andExpect(jsonPath("$.noElegibles[0].razon").value("Pendiente de verificar en el RUNT"));

        mvc.perform(post("/api/vehiculos/EFG456/verificar"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verificadoEnRunt").value("2026-12-13"));
        mvc.perform(get("/api/vehiculos/pendientes")).andExpect(jsonPath("$", hasSize(0)));
        mvc.perform(post("/api/asignaciones"))
                .andExpect(jsonPath("$.asignados[0].placa").value("EFG456"));
    }

    @Test
    void autoservicioExigeAutorizacionCedulaValidaYNoRepite() throws Exception {
        mvc.perform(post("/api/autoservicio/solicitudes").contentType(MediaType.APPLICATION_JSON)
                        .content(PEDIR.formatted("EFG456", "1012345678", false)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value(org.hamcrest.Matchers.containsString("autorizar")));
        mvc.perform(post("/api/autoservicio/solicitudes").contentType(MediaType.APPLICATION_JSON)
                        .content(PEDIR.formatted("EFG456", "12AB", true)))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/autoservicio/solicitudes").contentType(MediaType.APPLICATION_JSON)
                        .content(PEDIR.formatted("EFG456", "1012345678", true)))
                .andExpect(status().isCreated());
        mvc.perform(post("/api/autoservicio/solicitudes").contentType(MediaType.APPLICATION_JSON)
                        .content(PEDIR.formatted("EFG456", "1012345678", true)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value(org.hamcrest.Matchers.containsString("Ya hay")));
    }

    @Test
    void autoservicioNoCambiaDatosDeUnVehiculoYaVerificado() throws Exception {
        registrar("EFG456", "2027-09-09");
        mvc.perform(post("/api/autoservicio/solicitudes").contentType(MediaType.APPLICATION_JSON)
                        .content(PEDIR.formatted("EFG456", "1012345678", true)))
                .andExpect(jsonPath("$.estado").value("VERIFICADA"));
        mvc.perform(get("/api/vehiculos/EFG456")).andExpect(jsonPath("$.vehiculo.soatVence").value("2027-09-09"));
    }

    @Test
    void leeElTextoPegadoDelRuntYRechazaOtraPlaca() throws Exception {
        String texto = "Placa\tEFG456\nMarca\tKIA\nModelo\t2020\nSOAT\nFecha fin de vigencia\t15/08/2027\n";
        String cuerpo = new com.fasterxml.jackson.databind.ObjectMapper()
                .writeValueAsString(java.util.Map.of("placa", "EFG456", "texto", texto));
        mvc.perform(post("/api/runt/leer-texto").contentType(MediaType.APPLICATION_JSON).content(cuerpo))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.datos.marca").value("KIA"))
                .andExpect(jsonPath("$.datos.soatVence").value("2027-08-15"));

        String otra = new com.fasterxml.jackson.databind.ObjectMapper()
                .writeValueAsString(java.util.Map.of("placa", "XYZ999", "texto", texto));
        mvc.perform(post("/api/runt/leer-texto").contentType(MediaType.APPLICATION_JSON).content(otra))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("El texto pegado es de la placa EFG456, no de XYZ999"));
    }

    @Test
    void autoservicioUsaLasFechasDelTextoPegado() throws Exception {
        String cuerpo = new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsString(java.util.Map.of(
                "placa", "EFG456", "cedula", "1012345678", "nombre", "Luis", "autorizaTratamientoDatos", true,
                "textoRunt", "Marca\tKIA\nSOAT\nFin vigencia 15/08/2027\nRevisión técnico-mecánica\nVence 01/02/2027"));
        mvc.perform(post("/api/autoservicio/solicitudes").contentType(MediaType.APPLICATION_JSON).content(cuerpo))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.estado").value("PENDIENTE_VERIFICACION"));
        mvc.perform(get("/api/vehiculos/EFG456"))
                .andExpect(jsonPath("$.vehiculo.marca").value("KIA"))
                .andExpect(jsonPath("$.vehiculo.soatVence").value("2027-08-15"))
                .andExpect(jsonPath("$.vehiculo.tecnomecanicaVence").value("2027-02-01"));
    }

    @Test
    void sinApiKeyLaConsultaAutomaticaEstaApagada() throws Exception {
        mvc.perform(get("/api/autoservicio/config")).andExpect(jsonPath("$.consultaAutomatica").value(false));
        mvc.perform(post("/api/vehiculos/EFG456/consulta-runt").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"documento\":\"1\",\"autorizaTratamientoDatos\":true}"))
                .andExpect(status().isServiceUnavailable());
    }
}
