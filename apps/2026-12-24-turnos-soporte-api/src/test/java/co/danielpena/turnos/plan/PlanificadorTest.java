package co.danielpena.turnos.plan;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;

import java.time.Duration;
import java.time.LocalDate;
import java.util.List;
import java.util.stream.IntStream;

import org.junit.jupiter.api.Assertions;
import org.junit.jupiter.api.Test;

import co.danielpena.turnos.festivos.FestivosColombia;
import co.danielpena.turnos.plan.Plan.Guardia;
import co.danielpena.turnos.plan.Plan.Resumen;
import co.danielpena.turnos.plan.SolicitudPlan.Ausencia;
import co.danielpena.turnos.plan.SolicitudPlan.Persona;

class PlanificadorTest {

    private static final LocalDate LUNES = LocalDate.of(2026, 11, 23);

    private final Planificador planificador = new Planificador(new FestivosColombia());

    @Test
    void clasificaLosDiasConLosFestivosDeColombia() {
        Plan plan = planificar(LocalDate.of(2026, 12, 24), LocalDate.of(2026, 12, 27), 1, persona("Ana"), persona("Luis"));

        assertThat(plan.guardias()).extracting(Guardia::tipo).containsExactly(
                TipoDia.HABIL, TipoDia.DOMINGO_FESTIVO, TipoDia.SABADO, TipoDia.DOMINGO_FESTIVO);
        assertThat(plan.guardias()).extracting(Guardia::puntos).containsExactly(1, 3, 2, 3);
        assertThat(plan.guardias()).extracting(Guardia::festivo).containsExactly(null, "Navidad", null, null);
        assertThat(plan.guardias().get(0).diaSemana()).isEqualTo("jueves");
    }

    @Test
    void reparteLosMismosPuntosCuandoTodosEstanDisponibles() {
        // Dos semanas sin festivos: 2 x (5 x 1 + 2 + 3) = 20 puntos entre 4 personas.
        Plan plan = planificar(LUNES, LUNES.plusDays(13), 1,
                persona("Ana"), persona("Luis"), persona("Marta"), persona("Jorge"));

        assertThat(plan.resumen()).extracting(Resumen::puntos).containsOnly(5);
        assertThat(plan.resumen()).extracting(Resumen::saldoFinal).containsOnly(0.0);
        assertThat(plan.diasSinCubrir()).isEmpty();
    }

    @Test
    void respetaElDescansoEntreGuardias() {
        Plan plan = planificar(LUNES, LUNES.plusDays(29), 2, persona("Ana"), persona("Luis"), persona("Marta"), persona("Jorge"));

        List<Guardia> guardias = plan.guardias();
        for (int d = 0; d < guardias.size() - 2; d++) {
            assertThat(guardias.get(d).persona())
                    .isNotEqualTo(guardias.get(d + 1).persona())
                    .isNotEqualTo(guardias.get(d + 2).persona());
        }
    }

    @Test
    void quienTieneVacacionesNoHaceGuardiaNiQuedaDebiendoPuntos() {
        Persona ana = new Persona("Ana", List.of(new Ausencia(LUNES, LUNES.plusDays(6), "vacaciones")), null, null);

        Plan plan = planificar(LUNES, LUNES.plusDays(13), 1, ana, persona("Luis"), persona("Marta"));

        assertThat(plan.guardias().subList(0, 7)).extracting(Guardia::persona).doesNotContain("Ana");
        Resumen deAna = plan.resumen().get(0);
        // Ana estuvo 7 de 35 días-persona, así que su cuota es la quinta parte del total.
        int total = plan.resumen().stream().mapToInt(Resumen::puntos).sum();
        assertThat(deAna.cuota()).isCloseTo(total / 5.0, within(0.01));
        assertThat(Math.abs(deAna.saldoFinal())).isLessThanOrEqualTo(1);
    }

    @Test
    void compensaElSaldoDelPlanAnterior() {
        Persona cargada = new Persona("Ana", null, 4.0, null);
        Persona aliviada = new Persona("Luis", null, -4.0, null);

        Plan plan = planificar(LUNES, LUNES.plusDays(13), 0, cargada, aliviada);

        assertThat(plan.resumen()).extracting(Resumen::puntos).containsExactly(6, 14);
        assertThat(plan.resumen()).extracting(Resumen::saldoFinal).containsOnly(0.0);
    }

    @Test
    void elDescansoTambienCuentaDesdeElPlanAnterior() {
        Persona ana = new Persona("Ana", null, -50.0, LUNES.minusDays(1));

        Plan plan = planificar(LUNES, LUNES.plusDays(3), 2, ana, persona("Luis"), persona("Marta"), persona("Jorge"));

        assertThat(plan.guardias().subList(0, 2)).extracting(Guardia::persona).doesNotContain("Ana");
        assertThat(plan.guardias().subList(2, 4)).extracting(Guardia::persona).contains("Ana");
    }

    @Test
    void explicaPorQueUnDiaQuedoSinCubrir() {
        Persona luis = new Persona("Luis", List.of(new Ausencia(LUNES.plusDays(1), LUNES.plusDays(1), "cita médica")), null, null);
        Persona ana = new Persona("Ana", null, null, LUNES);

        Plan plan = planificar(LUNES.plusDays(1), LUNES.plusDays(2), 1, ana, luis);

        assertThat(plan.diasSinCubrir()).containsExactly(LUNES.plusDays(1));
        assertThat(plan.guardias().get(0).persona()).isNull();
        assertThat(plan.guardias().get(0).motivoSinCubrir()).isEqualTo("Ana: descanso entre guardias; Luis: cita médica");
        assertThat(plan.guardias().get(1).motivoSinCubrir()).isNull();
    }

    @Test
    void conservaLaUltimaGuardiaAnteriorSiLaPersonaNoTuvoTurnos() {
        LocalDate anterior = LUNES.minusDays(10);
        Persona ana = new Persona("Ana", List.of(new Ausencia(LUNES, LUNES, null)), null, anterior);

        Plan plan = planificar(LUNES, LUNES, 1, ana, persona("Luis"));

        assertThat(plan.resumen()).extracting(Resumen::ultimaGuardia).containsExactly(anterior, LUNES);
    }

    @Test
    void laMismaSolicitudDaSiempreElMismoPlan() {
        Persona[] equipo = {persona("Ana"), persona("Luis"), persona("Marta")};

        assertThat(planificar(LUNES, LUNES.plusDays(60), 1, equipo))
                .isEqualTo(planificar(LUNES, LUNES.plusDays(60), 1, equipo));
    }

    @Test
    void resuelveElCasoMasGrandePermitidoEnPocosSegundos() {
        Persona[] equipo = IntStream.rangeClosed(1, 15).mapToObj(i -> persona("Persona " + i)).toArray(Persona[]::new);

        Plan plan = Assertions.assertTimeout(Duration.ofSeconds(10),
                () -> planificar(LUNES, LUNES.plusDays(91), 3, equipo));

        assertThat(plan.diasSinCubrir()).isEmpty();
        assertThat(plan.resumen()).allSatisfy(r -> assertThat(Math.abs(r.saldoFinal())).isLessThanOrEqualTo(1));
    }

    @Test
    void rechazaSolicitudesIncoherentes() {
        Persona ana = persona("Ana");
        Persona ausenciaInvertida = new Persona("Ana", List.of(new Ausencia(LUNES, LUNES.minusDays(1), null)), null, null);
        Persona guardiaFutura = new Persona("Ana", null, null, LUNES);

        assertThatThrownBy(() -> planificar(LUNES, LUNES.minusDays(1), 1, ana)).hasMessageContaining("anterior a la inicial");
        assertThatThrownBy(() -> planificar(LUNES, LUNES.plusDays(92), 1, ana)).hasMessageContaining("máximo 92 días");
        assertThatThrownBy(() -> planificar(LUNES, LUNES, 1, ana, persona(" ANA "))).hasMessageContaining("repetida");
        assertThatThrownBy(() -> planificar(LUNES, LUNES, 1, ausenciaInvertida)).hasMessageContaining("termina antes de empezar");
        assertThatThrownBy(() -> planificar(LUNES, LUNES, 1, guardiaFutura)).hasMessageContaining("anterior al inicio del plan");
    }

    private Plan planificar(LocalDate inicio, LocalDate fin, int descanso, Persona... personas) {
        return planificador.planificar(new SolicitudPlan("Soporte", inicio, fin, null, descanso, null, List.of(personas)));
    }

    private static Persona persona(String nombre) {
        return new Persona(nombre, null, null, null);
    }
}
