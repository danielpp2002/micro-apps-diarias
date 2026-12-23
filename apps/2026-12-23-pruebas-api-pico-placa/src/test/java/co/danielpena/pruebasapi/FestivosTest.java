package co.danielpena.pruebasapi;

import static co.danielpena.pruebasapi.soporte.ClientePicoPlaca.exito;
import static co.danielpena.pruebasapi.soporte.ClientePicoPlaca.festivos;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItems;

import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import co.danielpena.pruebasapi.soporte.PruebaDeApi;

@PruebaDeApi
@DisplayName("Festivos de Colombia")
class FestivosTest {

    @ParameterizedTest(name = "{0}: Viernes Santo {1}, Reyes {2}")
    @CsvSource({
        "2025, 2025-04-18, 2025-01-06",
        "2026, 2026-04-03, 2026-01-12",
        "2027, 2027-03-26, 2027-01-11"
    })
    void calculaFestivosMovilesYTrasladados(int anio, String viernesSanto, String reyes) {
        festivos(anio).then().spec(exito()).body("fecha", hasItems(viernesSanto, reyes));
    }

    @ParameterizedTest
    @ValueSource(ints = {1984, 2026, 2200})
    void vienenEnOrdenYSonDelAnioPedido(int anio) {
        List<String> textos = festivos(anio).then().spec(exito()).extract().path("fecha");
        List<LocalDate> fechas = textos.stream().map(LocalDate::parse).toList();

        assertThat(fechas).hasSize(18).isSorted().allMatch(fecha -> fecha.getYear() == anio);
    }
}
