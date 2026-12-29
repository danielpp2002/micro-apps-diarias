package co.danielpena.inestables.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import co.danielpena.inestables.analisis.Diagnostico;
import co.danielpena.inestables.analisis.Informe;
import co.danielpena.inestables.registro.HistorialService;

@SpringBootTest
@ActiveProfiles("demo")
class DatosDemoTest {

    @Autowired
    private HistorialService historial;

    @Test
    void laDemostracionTraeUnEjemploDeCadaDiagnostico() {
        Informe informe = historial.informe("tienda-demo", "main", 30);
        assertThat(informe.pruebas()).extracting(p -> p.nombre(), p -> p.diagnostico(), p -> p.lentitud() != null)
                .containsExactly(
                        tuple("confirmaElPago", Diagnostico.INESTABLE, false),
                        tuple("calculaFechaDeEntrega", Diagnostico.ROTA, false),
                        tuple("enviaConfirmacion", Diagnostico.SOSPECHOSA, false),
                        tuple("filtraPorCategoria", Diagnostico.ESTABLE, true));
        assertThat(informe.ejecuciones().stream().filter(e -> e.caida())).hasSize(1);
        assertThat(informe.resumen().rojas()).isEqualTo(8);
        assertThat(informe.resumen().rojasSoloPorInestables()).isEqualTo(2);
    }
}
