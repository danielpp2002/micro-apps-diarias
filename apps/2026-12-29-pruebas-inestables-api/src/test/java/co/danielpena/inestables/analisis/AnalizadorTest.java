package co.danielpena.inestables.analisis;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import co.danielpena.inestables.analisis.Informe.PruebaAnalizada;
import co.danielpena.inestables.reporte.CasoPrueba;
import co.danielpena.inestables.reporte.Estado;

class AnalizadorTest {

    /** Cada letra del historial es una ejecución; cada letra de commits, su código. */
    @ParameterizedTest(name = "{0} con commits {1} es {2}")
    @CsvSource({
            "PPPP,      abcd,   ESTABLE",
            "OOOO,      abcd,   ESTABLE",
            // Mismo código, distinto resultado.
            "PFPP,      abbc,   INESTABLE",
            "PPF,       abb,    INESTABLE",
            "PRPP,      abcd,   INESTABLE",
            // Falló una vez y se arregló: es el ciclo normal de trabajo.
            "PFFP,      abcd,   ESTABLE",
            "FFPP,      abcd,   ESTABLE",
            "PFPFP,     abcde,  SOSPECHOSA",
            "PFPFF,     abcde,  ROTA",
            "FPFP,      abcd,   ESTABLE",
            "PPFF,      abcd,   ROTA",
            "FFFF,      aabb,   ROTA",
            // Omitida o ausente no cuenta como resultado.
            "PFO,       abc,    ROTA",
            "PF-,       abc,    ROTA",
            "PFOPOFP,   abcdefg, SOSPECHOSA",
    })
    void diagnostica(String historial, String commits, Diagnostico esperado) {
        Informe informe = analizar(commits, Map.of("x", historial));
        if (esperado == Diagnostico.ESTABLE) {
            assertThat(informe.pruebas()).isEmpty();
        } else {
            assertThat(informe.pruebas()).singleElement().satisfies(p -> {
                assertThat(p.diagnostico()).isEqualTo(esperado);
                assertThat(p.historial()).isEqualTo(historial);
                assertThat(p.evidencias()).isNotEmpty();
            });
        }
    }

    @Test
    void explicaPorQueEsInestable() {
        PruebaAnalizada p = analizar("abbcd", Map.of("x", "PFPRF")).pruebas().get(0);
        assertThat(p.evidencias()).containsExactly(
                "Pasó solo al reintentar en 1 ejecución", "Pasó y falló con el mismo código: bbbbbbb");
        assertThat(p.fallidas()).isEqualTo(2);
        assertThat(p.ejecutadas()).isEqualTo(5);
        assertThat(p.ultimoError()).isEqualTo("error 4");
    }

    @Test
    void indicaDesdeQueCommitEstaRota() {
        PruebaAnalizada p = analizar("abcde", Map.of("x", "PPFOF")).pruebas().get(0);
        assertThat(p.fallaDesde()).isEqualTo("c".repeat(40));
        assertThat(p.rachaFallos()).isEqualTo(2);
        assertThat(p.evidencias()).containsExactly("Falla desde ccccccc (2 ejecuciones)");
    }

    @Test
    void unaEjecucionCaidaNoVuelveInestablesALasDemas() {
        Map<String, String> pruebas = new LinkedHashMap<>();
        for (int i = 0; i < 6; i++) {
            pruebas.put("sana" + i, "PFPP");
        }
        Informe informe = analizar("abbc", pruebas);
        assertThat(informe.pruebas()).isEmpty();
        assertThat(informe.ejecuciones()).extracting(e -> e.caida()).containsExactly(false, true, false, false);
        assertThat(informe.resumen().rojas()).isEqualTo(1);
        assertThat(informe.resumen().rojasSoloPorInestables()).isZero();
    }

    @Test
    void siTodoSigueCaidoLasPruebasSiAparecenRotas() {
        Map<String, String> pruebas = new LinkedHashMap<>();
        for (int i = 0; i < 6; i++) {
            pruebas.put("x" + i, "PPF");
        }
        assertThat(analizar("abc", pruebas).resumen().rotas()).isEqualTo(6);
    }

    @Test
    void conPocosFallosNoSeConsideraCaida() {
        Map<String, String> pruebas = new LinkedHashMap<>();
        for (int i = 0; i < 4; i++) {
            pruebas.put("x" + i, "PFP");
        }
        assertThat(analizar("abb", pruebas).resumen().inestables()).isEqualTo(4);
    }

    @Test
    void cuentaLasEjecucionesEnRojoSoloPorInestables() {
        Informe informe = analizar("abbcd", Map.of("intermitente", "PFPFP", "rota", "PPPFF"));
        assertThat(informe.resumen().rojas()).isEqualTo(3);
        assertThat(informe.resumen().rojasSoloPorInestables()).isEqualTo(1);
    }

    @Test
    void olvidaLasPruebasRetiradas() {
        Informe informe = analizar("abcde", Map.of("vieja", "PF---", "reciente", "PPF--"));
        assertThat(informe.resumen().retiradas()).isEqualTo(1);
        assertThat(informe.pruebas()).extracting(PruebaAnalizada::nombre).containsExactly("reciente");
    }

    @Test
    void ordenaPrimeroInestablesYLuegoPorCantidadDeFallos() {
        Map<String, String> pruebas = new LinkedHashMap<>();
        pruebas.put("rota", "PPPF");
        pruebas.put("inestable1", "PFPP");
        pruebas.put("inestable2", "FFPP");
        assertThat(analizar("aaab", pruebas).pruebas()).extracting(PruebaAnalizada::nombre)
                .containsExactly("inestable2", "inestable1", "rota");
    }

    @Test
    void mismoNombreEnClasesDistintasSonPruebasDistintas() {
        Corrida c = new Corrida(1, "a".repeat(40), Instant.EPOCH, List.of(
                new CasoPrueba("A", "x", Estado.PASO, 1L, null), new CasoPrueba("B", "x", Estado.FALLO, 1L, "e")));
        Informe informe = Analizador.analizar(List.of(c));
        assertThat(informe.resumen().pruebas()).isEqualTo(2);
        assertThat(informe.pruebas()).extracting(PruebaAnalizada::clase).containsExactly("B");
    }

    private static Informe analizar(String commits, Map<String, String> pruebas) {
        List<Corrida> corridas = new ArrayList<>();
        for (int i = 0; i < commits.length(); i++) {
            List<CasoPrueba> casos = new ArrayList<>();
            for (Map.Entry<String, String> prueba : pruebas.entrySet()) {
                char letra = prueba.getValue().charAt(i);
                for (Estado estado : Estado.values()) {
                    if (estado.letra() == letra) {
                        casos.add(new CasoPrueba("Clase", prueba.getKey(), estado, 10L,
                                estado == Estado.FALLO ? "error " + i : null));
                    }
                }
            }
            corridas.add(new Corrida(i, String.valueOf(commits.charAt(i)).repeat(40), Instant.EPOCH.plusSeconds(i), casos));
        }
        return Analizador.analizar(corridas);
    }
}
