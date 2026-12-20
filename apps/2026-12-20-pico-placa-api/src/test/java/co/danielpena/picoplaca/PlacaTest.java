package co.danielpena.picoplaca;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

import co.danielpena.picoplaca.dominio.Placa;
import co.danielpena.picoplaca.dominio.PlacaInvalidaException;
import co.danielpena.picoplaca.dominio.TipoVehiculo;

class PlacaTest {

    @Test
    void normalizaEspaciosGuionesYMinusculas() {
        Placa placa = Placa.de(" abc-123 ");
        assertThat(placa.valor()).isEqualTo("ABC123");
        assertThat(placa.tipo()).isEqualTo(TipoVehiculo.CARRO);
        assertThat(placa.primerDigito()).isEqualTo(1);
        assertThat(placa.ultimoDigito()).isEqualTo(3);
    }

    @Test
    void reconoceMotosYSusDigitos() {
        Placa moto = Placa.de("xyz47k");
        assertThat(moto.tipo()).isEqualTo(TipoVehiculo.MOTO);
        assertThat(moto.primerDigito()).isEqualTo(4);
        assertThat(moto.ultimoDigito()).isEqualTo(7);
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "AB1234", "ABCD12", "123ABC", "ABC12", "ABC1234", "ÑBC123"})
    void rechazaFormatosNoColombianos(String texto) {
        assertThatThrownBy(() -> Placa.de(texto)).isInstanceOf(PlacaInvalidaException.class);
    }
}
