package co.danielpena.parqueadero.servicio;

import co.danielpena.parqueadero.dominio.Solicitud;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;

class CalculadoraPrioridadTest {

    private final CalculadoraPrioridad calc = new CalculadoraPrioridad(ReglasPrioridad.porDefecto());

    private static Solicitud solicitud() {
        return new Solicitud("ABC123", "Ana", "123", LocalDateTime.of(2026, 12, 1, 8, 0));
    }

    @Test
    void sinBeneficiosEsCero() {
        Puntaje p = calc.calcular(solicitud());
        assertThat(p.total()).isZero();
        assertThat(p.motivos()).isEmpty();
    }

    @Test
    void sumaTodosLosBeneficios() {
        Solicitud s = solicitud();
        s.setDiscapacidad(true);
        s.setMovilidadReducida(true);
        s.setJornadaCompleta(true);
        s.setOcupantes(3);
        s.setAntiguedadAnios(2);
        Puntaje p = calc.calcular(s);
        assertThat(p.total()).isEqualTo(100 + 60 + 40 + 20 + 4);
        assertThat(p.motivos()).hasSize(5).contains("Jornada completa +40", "Carro compartido (2 acompañantes) +20");
    }

    @Test
    void topaAcompanantesYAntiguedad() {
        Solicitud s = solicitud();
        s.setOcupantes(9);
        s.setAntiguedadAnios(30);
        assertThat(calc.calcular(s).total()).isEqualTo(3 * 10 + 5 * 2);
    }

    @Test
    void ignoraValoresNegativos() {
        Solicitud s = solicitud();
        s.setOcupantes(0);
        s.setAntiguedadAnios(-4);
        assertThat(calc.calcular(s).total()).isZero();
    }

    @Test
    void jornadaCompletaPesaMasQueAntiguedadMaxima() {
        Solicitud todoElDia = solicitud();
        todoElDia.setJornadaCompleta(true);
        Solicitud antiguo = solicitud();
        antiguo.setAntiguedadAnios(20);
        assertThat(calc.calcular(todoElDia).total()).isGreaterThan(calc.calcular(antiguo).total());
    }
}
