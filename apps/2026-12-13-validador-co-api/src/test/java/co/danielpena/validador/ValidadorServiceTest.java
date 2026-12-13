package co.danielpena.validador;

import co.danielpena.validador.service.ValidadorService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ValidadorServiceTest {

    private final ValidadorService service = new ValidadorService();

    @ParameterizedTest(name = "NIT {0} tiene DV {1}")
    @CsvSource({
            "899999068, 1",   // Ecopetrol
            "860034313, 7",   // Banco Davivienda
            "800197268, 4",   // DIAN
            "890903938, 8"    // Bancolombia
    })
    void calculaDigitoDeVerificacion(String nit, int dvEsperado) {
        assertThat(service.calcularDigitoVerificacion(nit)).isEqualTo(dvEsperado);
    }

    @Test
    void nitConDvCorrectoEsValido() {
        var r = service.validarNit("899.999.068-1");
        assertThat(r.valido()).isTrue();
        assertThat(r.detalles()).containsEntry("formateado", "899.999.068-1");
    }

    @Test
    void nitConDvIncorrectoNoEsValido() {
        var r = service.validarNit("899999068-5");
        assertThat(r.valido()).isFalse();
        assertThat(r.mensaje()).contains("se esperaba 1");
    }

    @Test
    void nitSinDvDevuelveElDvCalculado() {
        var r = service.validarNit("860034313");
        assertThat(r.valido()).isTrue();
        assertThat(r.detalles()).containsEntry("digitoVerificacion", 7);
    }

    @Test
    void calculoDvRechazaLetras() {
        assertThatThrownBy(() -> service.calcularDigitoVerificacion("12A45"))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @ParameterizedTest
    @ValueSource(strings = {"1020304050", "79.123.456", "123456"})
    void cedulasValidas(String cedula) {
        assertThat(service.validarCedula(cedula).valido()).isTrue();
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "12345", "12345678901", "0123456", "12A456"})
    void cedulasInvalidas(String cedula) {
        assertThat(service.validarCedula(cedula).valido()).isFalse();
    }

    @ParameterizedTest(name = "{0} es {1}")
    @CsvSource({"ABC123, carro", "abc-123, carro", "XYZ12D, moto", "R12345, remolque"})
    void reconoceTipoDePlaca(String placa, String tipo) {
        var r = service.validarPlaca(placa);
        assertThat(r.valido()).isTrue();
        assertThat(r.detalles()).containsEntry("tipoVehiculo", tipo);
    }

    @Test
    void placaMotoUsaUltimoNumeroNoLaLetra() {
        assertThat(service.validarPlaca("XYZ12D").detalles()).containsEntry("ultimoDigito", 2);
    }

    @ParameterizedTest
    @ValueSource(strings = {"AB1234", "ABCD12", "123ABC"})
    void placasInvalidas(String placa) {
        assertThat(service.validarPlaca(placa).valido()).isFalse();
    }

    @ParameterizedTest
    @ValueSource(strings = {"3001234567", "+57 300 123 4567", "573001234567", "(300) 123-4567"})
    void celularesValidos(String celular) {
        var r = service.validarCelular(celular);
        assertThat(r.valido()).isTrue();
        assertThat(r.detalles()).containsEntry("formateado", "+57 300 123 4567");
    }

    @ParameterizedTest
    @ValueSource(strings = {"6011234567", "300123456", "30012345678"})
    void celularesInvalidos(String celular) {
        assertThat(service.validarCelular(celular).valido()).isFalse();
    }
}
