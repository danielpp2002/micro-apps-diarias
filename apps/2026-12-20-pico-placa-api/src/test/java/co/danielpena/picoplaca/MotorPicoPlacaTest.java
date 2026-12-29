package co.danielpena.picoplaca;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import co.danielpena.picoplaca.config.PicoPlacaProperties;
import co.danielpena.picoplaca.config.PicoPlacaProperties.Ciudad;
import co.danielpena.picoplaca.config.PicoPlacaProperties.Digito;
import co.danielpena.picoplaca.config.PicoPlacaProperties.Esquema;
import co.danielpena.picoplaca.config.PicoPlacaProperties.Franja;
import co.danielpena.picoplaca.config.PicoPlacaProperties.Regla;
import co.danielpena.picoplaca.dominio.TipoVehiculo;
import co.danielpena.picoplaca.festivos.FestivosColombia;
import co.danielpena.picoplaca.motor.CiudadNoEncontradaException;
import co.danielpena.picoplaca.motor.DiaRestringido;
import co.danielpena.picoplaca.motor.MotorPicoPlaca;
import co.danielpena.picoplaca.motor.ResultadoConsulta;

class MotorPicoPlacaTest {

    private static final Franja DIA_COMPLETO = new Franja(LocalTime.of(6, 0), LocalTime.of(21, 0));

    private static final Regla PARIDAD = new Regla(TipoVehiculo.CARRO, Esquema.PARIDAD_DIA, null, null,
            List.of(6, 7, 8, 9, 0), List.of(1, 2, 3, 4, 5), List.of(DIA_COMPLETO), null, false);

    private static final Map<DayOfWeek, List<Integer>> SEMANA = Map.of(
            DayOfWeek.MONDAY, List.of(1, 2), DayOfWeek.TUESDAY, List.of(3, 4),
            DayOfWeek.WEDNESDAY, List.of(5, 6), DayOfWeek.THURSDAY, List.of(7, 8),
            DayOfWeek.FRIDAY, List.of(9, 0), DayOfWeek.SATURDAY, List.of(1, 3, 5, 7, 9));

    private static final Regla SEMANAL_DOS_FRANJAS = new Regla(TipoVehiculo.CARRO, Esquema.DIA_SEMANA, null, SEMANA,
            null, null, List.of(new Franja(LocalTime.of(6, 30), LocalTime.of(8, 30)),
                    new Franja(LocalTime.of(17, 30), LocalTime.of(19, 30))), null, false);

    private static final Regla MOTO_PRIMER_DIGITO = new Regla(TipoVehiculo.MOTO, Esquema.DIA_SEMANA, Digito.PRIMERO,
            SEMANA, null, null, List.of(new Franja(LocalTime.of(7, 0), LocalTime.of(19, 0))),
            Set.of(DayOfWeek.MONDAY, DayOfWeek.TUESDAY, DayOfWeek.WEDNESDAY, DayOfWeek.THURSDAY,
                    DayOfWeek.FRIDAY, DayOfWeek.SATURDAY), false);

    private final MotorPicoPlaca motor = new MotorPicoPlaca(new PicoPlacaProperties(Map.of(
            "bogota", new Ciudad("Bogotá", "prueba", List.of(PARIDAD)),
            "villa", new Ciudad("Villa", "prueba", List.of(SEMANAL_DOS_FRANJAS, MOTO_PRIMER_DIGITO)))),
            new FestivosColombia());

    @Test
    void placaParEnDiaParYDentroDeLaFranjaNoPuedeCircular() {
        // Martes 22 de diciembre de 2026: día par.
        ResultadoConsulta r = motor.consultar("bogota", "ABC126", LocalDateTime.of(2026, 12, 22, 7, 0));

        assertThat(r.restriccionHoy()).isTrue();
        assertThat(r.puedeCircular()).isFalse();
        assertThat(r.digitoEvaluado()).isEqualTo(6);
        assertThat(r.diaSemana()).isEqualTo("martes");
        assertThat(r.franjas()).containsExactly("06:00-21:00");
        assertThat(r.mensaje()).contains("NO puede circular");
    }

    @ParameterizedTest
    @CsvSource({"05:59, true", "06:00, false", "20:59, false", "21:00, true"})
    void losLimitesDeLaFranjaIncluyenElInicioYExcluyenElFin(LocalTime hora, boolean puedeCircular) {
        ResultadoConsulta r = motor.consultar("bogota", "ABC126", LocalDate.of(2026, 12, 22).atTime(hora));
        assertThat(r.restriccionHoy()).isTrue();
        assertThat(r.puedeCircular()).isEqualTo(puedeCircular);
    }

    @Test
    void placaImparEnDiaParNoTieneRestriccionYSabeCualEsLaProxima() {
        ResultadoConsulta r = motor.consultar("bogota", "abc 121", LocalDateTime.of(2026, 12, 22, 7, 0));

        assertThat(r.restriccionHoy()).isFalse();
        assertThat(r.puedeCircular()).isTrue();
        assertThat(r.proximaRestriccion()).isEqualTo(LocalDate.of(2026, 12, 23));
    }

    @Test
    void enFestivoNoHayPicoYPlaca() {
        // Viernes 25 de diciembre de 2026: día impar, pero festivo.
        ResultadoConsulta r = motor.consultar("bogota", "ABC125", LocalDateTime.of(2026, 12, 25, 8, 0));

        assertThat(r.restriccionHoy()).isFalse();
        assertThat(r.festivo()).isEqualTo("Navidad");
        assertThat(r.mensaje()).contains("festivo");
        // El sábado 26 y el domingo 27 tampoco aplican: la siguiente es el martes 29 (impar).
        assertThat(r.proximaRestriccion()).isEqualTo(LocalDate.of(2026, 12, 29));
    }

    @Test
    void losFinesDeSemanaNoAplicanSiLaReglaNoLosIncluye() {
        assertThat(motor.consultar("bogota", "ABC126", LocalDateTime.of(2026, 12, 26, 8, 0)).restriccionHoy())
                .isFalse();
    }

    @Test
    void unaMotoNoQuedaRestringidaPorUnaReglaDeCarros() {
        assertThat(motor.consultar("bogota", "ABC16D", LocalDateTime.of(2026, 12, 22, 8, 0)).restriccionHoy())
                .isFalse();
    }

    @ParameterizedTest
    @CsvSource({"07:00, false", "12:00, true", "18:00, false", "19:30, true"})
    void conDosFranjasSePuedeCircularEntreEllas(LocalTime hora, boolean puedeCircular) {
        // Lunes 21 de diciembre de 2026, placa terminada en 1.
        ResultadoConsulta r = motor.consultar("villa", "ABC101", LocalDate.of(2026, 12, 21).atTime(hora));
        assertThat(r.franjas()).containsExactly("06:30-08:30", "17:30-19:30");
        assertThat(r.puedeCircular()).isEqualTo(puedeCircular);
    }

    @Test
    void lasMotosUsanElPrimerDigitoCuandoLaReglaLoIndica() {
        // XYZ19K: primer dígito 1 (lunes y sábado), último 9 (viernes).
        assertThat(motor.consultar("villa", "XYZ19K", LocalDateTime.of(2026, 12, 21, 10, 0)).restriccionHoy()).isTrue();
        assertThat(motor.consultar("villa", "XYZ19K", LocalDateTime.of(2026, 12, 26, 10, 0)).restriccionHoy()).isTrue();
        assertThat(motor.consultar("villa", "XYZ19K", LocalDateTime.of(2026, 12, 18, 10, 0)).restriccionHoy()).isFalse();
    }

    @Test
    void elCalendarioDelMesSaltaFestivosYFinesDeSemana() {
        List<DiaRestringido> dias = motor.calendario("bogota", "ABC126", YearMonth.of(2026, 12));

        assertThat(dias).extracting(d -> d.fecha().getDayOfMonth())
                .containsExactly(2, 4, 10, 14, 16, 18, 22, 24, 28, 30); // el 8 es festivo
        assertThat(dias.get(0).diaSemana()).isEqualTo("miércoles");
    }

    @Test
    void alFinalDelRangoDeFestivosRespondeSinProximaRestriccion() {
        ResultadoConsulta r = motor.consultar("bogota", "ABC121", LocalDateTime.of(2200, 12, 31, 7, 0));

        assertThat(r.restriccionHoy()).isTrue();
        assertThat(r.proximaRestriccion()).isNull();
    }

    @Test
    void ciudadDesconocidaLanzaExcepcion() {
        assertThatThrownBy(() -> motor.consultar("gotham", "ABC123", LocalDateTime.now()))
                .isInstanceOf(CiudadNoEncontradaException.class);
    }

    @Test
    void elIdDeCiudadNoDistingueMayusculas() {
        assertThat(motor.consultar(" Bogota ", "ABC123", LocalDateTime.of(2026, 12, 22, 7, 0)).ciudad())
                .isEqualTo("Bogotá");
    }

    @Test
    void rechazaUnaFranjaQueTerminaAntesDeEmpezar() {
        Regla mala = new Regla(TipoVehiculo.CARRO, Esquema.PARIDAD_DIA, null, null, List.of(1), List.of(2),
                List.of(new Franja(LocalTime.of(21, 0), LocalTime.of(6, 0))), null, false);
        assertThatThrownBy(() -> crear(mala)).hasMessageContaining("debe empezar antes de terminar");
    }

    @Test
    void rechazaDigitosFueraDeRango() {
        Regla mala = new Regla(TipoVehiculo.CARRO, Esquema.PARIDAD_DIA, null, null, List.of(12), List.of(2),
                List.of(DIA_COMPLETO), null, false);
        assertThatThrownBy(() -> crear(mala)).hasMessageContaining("entre 0 y 9");
    }

    @Test
    void rechazaUnEsquemaSinDigitos() {
        Regla mala = new Regla(TipoVehiculo.CARRO, Esquema.DIA_SEMANA, null, null, List.of(1), null,
                List.of(DIA_COMPLETO), null, false);
        assertThatThrownBy(() -> crear(mala)).hasMessageContaining("no tiene dígitos definidos");
    }

    private static MotorPicoPlaca crear(Regla regla) {
        return new MotorPicoPlaca(new PicoPlacaProperties(Map.of("x", new Ciudad("X", null, List.of(regla)))),
                new FestivosColombia());
    }
}
