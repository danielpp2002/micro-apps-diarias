package co.danielpena.picoplaca;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import co.danielpena.picoplaca.festivos.Festivo;
import co.danielpena.picoplaca.festivos.FestivosColombia;

class FestivosColombiaTest {

    private final FestivosColombia festivos = new FestivosColombia();

    @Test
    void calculaLos18FestivosDe2026() {
        assertThat(festivos.delAnio(2026)).extracting(Festivo::fecha).containsExactly(
                LocalDate.of(2026, 1, 1), LocalDate.of(2026, 1, 12), LocalDate.of(2026, 3, 23),
                LocalDate.of(2026, 4, 2), LocalDate.of(2026, 4, 3), LocalDate.of(2026, 5, 1),
                LocalDate.of(2026, 5, 18), LocalDate.of(2026, 6, 8), LocalDate.of(2026, 6, 15),
                LocalDate.of(2026, 6, 29), LocalDate.of(2026, 7, 20), LocalDate.of(2026, 8, 7),
                LocalDate.of(2026, 8, 17), LocalDate.of(2026, 10, 12), LocalDate.of(2026, 11, 2),
                LocalDate.of(2026, 11, 16), LocalDate.of(2026, 12, 8), LocalDate.of(2026, 12, 25));
    }

    @ParameterizedTest
    @CsvSource({"2024-03-31", "2025-04-20", "2026-04-05", "2027-03-28"})
    void festivosReligiososSalenDelDomingoDePascua(LocalDate pascua) {
        assertThat(festivos.esFestivo(pascua.minusDays(2))).as("Viernes Santo").isTrue();
        assertThat(festivos.esFestivo(pascua.minusDays(3))).as("Jueves Santo").isTrue();
        assertThat(festivos.esFestivo(pascua)).as("el domingo de Pascua no es festivo").isFalse();
    }

    @Test
    void elFestivoTrasladadoQuedaEnLunesYElDiaOriginalNo() {
        // 15 de agosto de 2026 cae sábado: el festivo pasa al lunes 17.
        assertThat(festivos.esFestivo(LocalDate.of(2026, 8, 15))).isFalse();
        assertThat(festivos.delAnio(2026))
                .contains(new Festivo(LocalDate.of(2026, 8, 17), "Asunción de la Virgen"));
    }

    @Test
    void todosLosFestivosTrasladablesDe2025CaenEnLunes() {
        assertThat(festivos.delAnio(2025))
                .filteredOn(f -> !f.nombre().contains("Santo") && !f.nombre().equals("Navidad"))
                .filteredOn(f -> !f.nombre().matches("Año Nuevo|Día del Trabajo|Día de la Independencia|Batalla de Boyacá|Inmaculada Concepción"))
                .allSatisfy(f -> assertThat(f.fecha().getDayOfWeek().getValue()).isEqualTo(1));
    }

    @Test
    void rechazaAniosFueraDeRango() {
        assertThatThrownBy(() -> festivos.delAnio(1900)).isInstanceOf(IllegalArgumentException.class);
    }
}
