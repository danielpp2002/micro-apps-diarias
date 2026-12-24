package co.danielpena.turnos.plan;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.util.Arrays;
import java.util.Random;

import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.RepetitionInfo;
import org.junit.jupiter.api.Test;

class AsignadorTest {

    @Test
    void anticipaLasAusenciasEnVezDeElegirSoloElMejorDeHoy() {
        // Mañana solo puede la persona 0. Un reparto ingenuo la gastaría hoy y dejaría mañana sin cubrir.
        boolean[][] disponible = {{true, true}, {true, false}};

        int[] asignacion = asignador(disponible, new int[] {1, 1}, 1).asignar();

        assertThat(asignacion).containsExactly(1, 0);
    }

    @Test
    void dejaElDiaVacioSiNadiePuede() {
        boolean[][] disponible = {{true, false, true}, {true, false, true}};

        int[] asignacion = asignador(disponible, new int[] {1, 1, 1}, 1).asignar();

        assertThat(asignacion[1]).isEqualTo(Asignador.NADIE);
        assertThat(asignacion[0]).isNotEqualTo(Asignador.NADIE);
        assertThat(asignacion[2]).isNotEqualTo(Asignador.NADIE);
    }

    /** Compara con fuerza bruta en 60 casos pequeños generados con semilla fija. */
    @RepeatedTest(60)
    void igualaALaFuerzaBrutaEnCoberturaYEquilibrio(RepetitionInfo repeticion) {
        Random azar = new Random(repeticion.getCurrentRepetition());
        int personas = 1 + azar.nextInt(4);
        int dias = 1 + azar.nextInt(7);
        int descanso = azar.nextInt(4);
        boolean[][] disponible = new boolean[personas][dias];
        for (boolean[] fila : disponible) {
            for (int d = 0; d < dias; d++) {
                fila[d] = azar.nextInt(10) < 6;
            }
        }
        int[] puntos = azar.ints(dias, 1, 4).toArray();

        Asignador asignador = asignador(disponible, puntos, descanso);
        int[] asignacion = asignador.asignar();
        FuerzaBruta optimo = new FuerzaBruta(asignador, disponible, descanso);
        optimo.explorar(new int[dias], 0);

        assertThat(cumpleReglas(asignacion, disponible, descanso)).isTrue();
        assertThat(sinCubrir(asignacion)).isEqualTo(optimo.sinCubrir);
        assertThat(asignador.desequilibrio(asignacion)).isCloseTo(optimo.desequilibrio, within(1e-6));
    }

    private static Asignador asignador(boolean[][] disponible, int[] puntos, int descanso) {
        double[] iguales = new double[disponible.length];
        Arrays.fill(iguales, 1);
        return new Asignador(disponible, puntos, iguales, new double[disponible.length], descanso);
    }

    /** Prueba todas las asignaciones: menos días sin cubrir primero y, a igualdad, menor desequilibrio. */
    private static final class FuerzaBruta {
        private final Asignador asignador;
        private final boolean[][] disponible;
        private final int descanso;
        private int sinCubrir = Integer.MAX_VALUE;
        private double desequilibrio = Double.POSITIVE_INFINITY;

        FuerzaBruta(Asignador asignador, boolean[][] disponible, int descanso) {
            this.asignador = asignador;
            this.disponible = disponible;
            this.descanso = descanso;
        }

        void explorar(int[] asignacion, int dia) {
            if (dia < asignacion.length) {
                for (int p = Asignador.NADIE; p < disponible.length; p++) {
                    asignacion[dia] = p;
                    explorar(asignacion, dia + 1);
                }
                return;
            }
            int vacios = AsignadorTest.sinCubrir(asignacion);
            if (vacios > sinCubrir || !cumpleReglas(asignacion, disponible, descanso)) {
                return;
            }
            double suDesequilibrio = asignador.desequilibrio(asignacion);
            if (vacios < sinCubrir || suDesequilibrio < desequilibrio) {
                sinCubrir = vacios;
                desequilibrio = suDesequilibrio;
            }
        }
    }

    private static boolean cumpleReglas(int[] asignacion, boolean[][] disponible, int descanso) {
        for (int d = 0; d < asignacion.length; d++) {
            if (asignacion[d] == Asignador.NADIE) {
                continue;
            }
            if (!disponible[asignacion[d]][d]) {
                return false;
            }
            for (int otro = d + 1; otro < asignacion.length && otro <= d + descanso; otro++) {
                if (asignacion[otro] == asignacion[d]) {
                    return false;
                }
            }
        }
        return true;
    }

    private static int sinCubrir(int[] asignacion) {
        return (int) Arrays.stream(asignacion).filter(p -> p == Asignador.NADIE).count();
    }
}
