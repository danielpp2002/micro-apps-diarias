package co.danielpena.inestables.analisis;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Collections;
import java.util.stream.LongStream;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;

import co.danielpena.inestables.analisis.DetectorLentitud.Comparacion;
import co.danielpena.inestables.analisis.Informe.Lentitud;

class DetectorLentitudTest {

    @Test
    void detectaUnAumentoSostenido() {
        assertThat(evaluar(200, 200, 210, 190, 200, 600, 610, 600, 590, 600)).isEqualTo(new Lentitud(200, 600, 3.0));
    }

    @Test
    void unPicoAisladoNoCuenta() {
        assertThat(evaluar(200, 200, 200, 200, 200, 200, 9000, 200, 9000, 200)).isNull();
    }

    @Test
    void ignoraDiferenciasQueNadieNota() {
        assertThat(evaluar(10, 10, 10, 10, 10, 60, 60, 60, 60, 60)).isNull();
        assertThat(evaluar(1000, 1000, 1000, 1000, 1000, 1300, 1300, 1300, 1300, 1300)).isNull();
    }

    @Test
    void siYaVariabaTantoNoEsNuevo() {
        assertThat(evaluar(200, 900, 200, 900, 200, 600, 600, 600, 600, 600)).isNull();
    }

    @Test
    void sinHistorialSuficienteNoOpina() {
        assertThat(evaluar(1, 1, 1, 1, 900, 900, 900, 900, 900)).isNull();
    }

    @Test
    void unaBaseDeCeroMilisegundosNoDivideEntreCero() {
        assertThat(evaluar(0, 0, 0, 0, 0, 500, 500, 500, 500, 500)).isEqualTo(new Lentitud(0, 500, 500.0));
    }

    @Test
    void descuentaLoQueSeFrenoTodaLaSuite() {
        Comparacion doble = comparar(200, 200, 200, 200, 200, 400, 400, 400, 400, 400);
        Comparacion sextuple = comparar(200, 200, 200, 200, 200, 1200, 1200, 1200, 1200, 1200);
        double factor = DetectorLentitud.factorEntorno(
                Stream.concat(Collections.nCopies(10, doble).stream(), Stream.of(sextuple)).toList());
        assertThat(factor).isEqualTo(2.0);
        assertThat(DetectorLentitud.evaluar(doble, factor)).isNull();
        assertThat(DetectorLentitud.evaluar(sextuple, factor)).isEqualTo(new Lentitud(200, 1200, 3.0));
    }

    @Test
    void conPocasPruebasOUnaSuiteMasRapidaNoAjusta() {
        Comparacion lenta = comparar(200, 200, 200, 200, 200, 400, 400, 400, 400, 400);
        Comparacion rapida = comparar(400, 400, 400, 400, 400, 200, 200, 200, 200, 200);
        assertThat(DetectorLentitud.factorEntorno(Collections.nCopies(9, lenta))).isEqualTo(1);
        assertThat(DetectorLentitud.factorEntorno(Collections.nCopies(10, rapida))).isEqualTo(1);
    }

    private static Comparacion comparar(long... duraciones) {
        return DetectorLentitud.comparar(LongStream.of(duraciones).boxed().toList());
    }

    private static Lentitud evaluar(long... duraciones) {
        return DetectorLentitud.evaluar(comparar(duraciones), 1);
    }
}
