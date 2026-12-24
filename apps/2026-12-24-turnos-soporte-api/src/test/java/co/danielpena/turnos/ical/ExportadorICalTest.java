package co.danielpena.turnos.ical;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.List;

import org.junit.jupiter.api.Test;

import co.danielpena.turnos.festivos.FestivosColombia;
import co.danielpena.turnos.plan.Plan;
import co.danielpena.turnos.plan.Planificador;
import co.danielpena.turnos.plan.SolicitudPlan;
import co.danielpena.turnos.plan.SolicitudPlan.Persona;

class ExportadorICalTest {

    private static final LocalDate NOCHEBUENA = LocalDate.of(2026, 12, 24);

    private final ExportadorICal exportador =
            new ExportadorICal(Clock.fixed(Instant.parse("2026-12-01T15:00:00Z"), ZoneOffset.UTC));

    @Test
    void escribeCadaGuardiaComoEventoDe24HorasEnUtc() {
        String ical = exportador.exportar(plan("Soporte", 2, "Ana", "Luis"), null);

        assertThat(ical).startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n").endsWith("END:VCALENDAR\r\n");
        assertThat(ical.split("BEGIN:VEVENT", -1)).hasSize(3);
        // 8:00 a. m. en Colombia son las 13:00 UTC.
        assertThat(ical).contains("DTSTAMP:20261201T150000Z",
                "DTSTART:20261224T130000Z\r\nDTEND:20261225T130000Z", "Festivo: Navidad");
    }

    @Test
    void exportaSoloLasGuardiasDeUnaPersona() {
        String ical = exportador.exportar(plan("Soporte", 4, "Ana", "Luis"), "Luis");

        assertThat(ical).contains("SUMMARY:Guardia de soporte: Luis").doesNotContain("Ana");
    }

    @Test
    void omiteLosDiasSinCubrir() {
        String ical = exportador.exportar(plan("Soporte", 2, "Ana"), null);

        assertThat(ical.split("BEGIN:VEVENT", -1)).hasSize(2);
    }

    @Test
    void rechazaUnaPersonaQueNoEstaEnElPlan() {
        Plan plan = plan("Soporte", 1, "Ana");

        assertThatThrownBy(() -> exportador.exportar(plan, "Pedro")).hasMessageContaining("no está en el plan");
    }

    @Test
    void elUidDependeDelEquipoYElDiaPeroNoDeLaPersona() {
        assertThat(uid(plan("Soporte", 1, "Ana"))).isEqualTo(uid(plan("Soporte", 1, "Luis")));
        assertThat(uid(plan("Soporte", 1, "Ana"))).isNotEqualTo(uid(plan("Redes", 1, "Ana")));
    }

    @Test
    void escapaLosCaracteresEspeciales() {
        assertThat(ExportadorICal.escapar("a,b;c\\d\r\ne")).isEqualTo("a\\,b\\;c\\\\d\\ne");
    }

    @Test
    void pliegaLasLineasLargasSinPartirCaracteres() {
        String original = "SUMMARY:" + "ñandú 🚨 ".repeat(20);
        StringBuilder ical = new StringBuilder();

        ExportadorICal.linea(ical, original);

        assertThat(ical.toString().split("\r\n")).hasSizeGreaterThan(1)
                .allSatisfy(l -> assertThat(l.getBytes(StandardCharsets.UTF_8).length).isLessThanOrEqualTo(75));
        assertThat(ical.toString().replace("\r\n ", "")).isEqualTo(original + "\r\n");
    }

    private static String uid(Plan plan) {
        ExportadorICal exportador = new ExportadorICal(Clock.systemUTC());
        return exportador.exportar(plan, null).lines().filter(l -> l.startsWith("UID:")).findFirst().orElseThrow();
    }

    private static Plan plan(String equipo, int dias, String... nombres) {
        List<Persona> personas = Arrays.stream(nombres).map(n -> new Persona(n, null, null, null)).toList();
        return new Planificador(new FestivosColombia()).planificar(new SolicitudPlan(equipo, NOCHEBUENA,
                NOCHEBUENA.plusDays(dias - 1), LocalTime.of(8, 0), 1, null, personas));
    }
}
