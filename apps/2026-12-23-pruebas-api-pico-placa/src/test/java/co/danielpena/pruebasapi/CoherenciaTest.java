package co.danielpena.pruebasapi;

import static co.danielpena.pruebasapi.soporte.ClientePicoPlaca.consultar;
import static co.danielpena.pruebasapi.soporte.ClientePicoPlaca.diasDelCalendario;
import static co.danielpena.pruebasapi.soporte.ClientePicoPlaca.exito;
import static co.danielpena.pruebasapi.soporte.ClientePicoPlaca.festivos;
import static co.danielpena.pruebasapi.soporte.ClientePicoPlaca.restringidoEl;
import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.stream.IntStream;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import co.danielpena.pruebasapi.soporte.PruebaDeApi;

/**
 * Propiedades que deben cumplirse entre endpoints, sin copiar las reglas de ninguna ciudad:
 * siguen sirviendo aunque un decreto cambie los dígitos o los horarios.
 */
@PruebaDeApi
@DisplayName("Coherencia entre endpoints")
class CoherenciaTest {

    @ParameterizedTest(name = "{1} en {0}, {2}")
    @CsvSource({
        "bogota,        ABC126, 2026-12",
        "bogota,        ABC121, 2027-03",
        "villa-ejemplo, ABC105, 2026-06",
        "villa-ejemplo, XYZ19K, 2026-11"
    })
    void elCalendarioCoincideConPreguntarDiaPorDia(String ciudad, String placa, YearMonth mes) {
        List<LocalDate> preguntando = diasDe(mes).stream()
                .filter(dia -> restringidoEl(ciudad, placa, dia))
                .toList();

        assertThat(diasDelCalendario(ciudad, placa, mes)).isNotEmpty().isEqualTo(preguntando);
    }

    @ParameterizedTest(name = "{1} en {0}")
    @CsvSource({"bogota, ABC126", "bogota, ABC121", "villa-ejemplo, ABC109", "villa-ejemplo, XYZ19K"})
    void laProximaRestriccionEsElSiguienteDiaDelCalendario(String ciudad, String placa) {
        List<LocalDate> dias = diasDelCalendario(ciudad, placa, YearMonth.of(2026, 12));

        for (int i = 0; i < dias.size() - 1; i++) {
            String proxima = consultar(ciudad, placa, dias.get(i).atTime(12, 0))
                    .then().spec(exito()).extract().path("proximaRestriccion");
            assertThat(proxima).as("próxima después de %s", dias.get(i)).isEqualTo(dias.get(i + 1).toString());
        }
    }

    @ParameterizedTest(name = "{0}")
    @CsvSource({"2026-12", "2027-01"})
    void ningunFestivoApareceEnElCalendario(YearMonth mes) {
        List<String> fechas = festivos(mes.getYear()).then().spec(exito()).extract().path("fecha");
        List<LocalDate> festivosDelMes = fechas.stream().map(LocalDate::parse)
                .filter(fecha -> YearMonth.from(fecha).equals(mes)).toList();
        assertThat(festivosDelMes).isNotEmpty();

        // Entre los diez últimos dígitos posibles, cada festivo sería restringido para alguna placa.
        for (int digito = 0; digito <= 9; digito++) {
            assertThat(diasDelCalendario("bogota", "ABC12" + digito, mes)).doesNotContainAnyElementsOf(festivosDelMes);
        }
    }

    private static List<LocalDate> diasDe(YearMonth mes) {
        return IntStream.rangeClosed(1, mes.lengthOfMonth()).mapToObj(mes::atDay).toList();
    }
}
