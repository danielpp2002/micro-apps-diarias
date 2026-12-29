package co.danielpena.parqueadero.servicio;

import co.danielpena.parqueadero.dominio.TipoVehiculo;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PlacasTest {

    @Test
    void normalizaEspaciosGuionesYMinusculas() {
        assertThat(Placas.normalizar(" abc-123 ")).isEqualTo("ABC123");
    }

    @Test
    void reconoceCarroYMoto() {
        assertThat(Placas.tipo("ABC123")).isEqualTo(TipoVehiculo.CARRO);
        assertThat(Placas.tipo("ABC12D")).isEqualTo(TipoVehiculo.MOTO);
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "AB123", "ABCD12", "123ABC", "ABC1234"})
    void rechazaFormatosInvalidos(String placa) {
        assertThatThrownBy(() -> Placas.normalizar(placa)).isInstanceOf(DatoInvalidoException.class);
    }

    @Test
    void rechazaNulo() {
        assertThatThrownBy(() -> Placas.normalizar(null)).hasMessageContaining("obligatoria");
    }
}
