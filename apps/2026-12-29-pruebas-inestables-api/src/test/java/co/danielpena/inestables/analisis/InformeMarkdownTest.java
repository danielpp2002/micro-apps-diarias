package co.danielpena.inestables.analisis;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;

import co.danielpena.inestables.reporte.CasoPrueba;
import co.danielpena.inestables.reporte.Estado;

class InformeMarkdownTest {

    @Test
    void unNombreHostilNoRompeLaTablaNiInsertaHtml() {
        String md = informe("suma | resta\n<img src=x> @daniel [a](http://x)", 1);
        String fila = md.lines().filter(l -> l.contains("suma")).findFirst().orElseThrow();
        assertThat(fila.chars().filter(c -> c == '|').count()).isEqualTo(5);
        assertThat(fila).contains("suma &#124; resta &#60;img").doesNotContain("<img", "@daniel", "](");
    }

    @Test
    void limitaLasFilasYDiceCuantasFaltan() {
        assertThat(informe("p", 53)).contains("Y 3 más en el informe JSON");
    }

    @Test
    void sinProblemasLoDiceEnUnaLinea() {
        String md = InformeMarkdown.escribir("tienda", "main", Analizador.analizar(List.of(
                new Corrida(1, "abcdef1", Instant.EPOCH, List.of(new CasoPrueba("A", "x", Estado.PASO, 1L, null))))));
        assertThat(md).contains("tienda (main)").endsWith("Ninguna prueba necesita atención.\n");
    }

    private static String informe(String nombre, int cantidad) {
        List<CasoPrueba> casos = new ArrayList<>();
        for (int i = 0; i < cantidad; i++) {
            casos.add(new CasoPrueba("Clase" + i, nombre, Estado.FALLO, 1L, "error"));
        }
        return InformeMarkdown.escribir("tienda", "main",
                Analizador.analizar(List.of(new Corrida(1, "abcdef1", Instant.EPOCH, casos))));
    }
}
