package co.danielpena.inestables.reporte;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class LectorJUnitTest {

    private final LectorJUnit lector = new LectorJUnit();

    @Test
    void leeUnReporteDeSurefireConReintentos() {
        List<CasoPrueba> casos = leer("""
                <?xml version="1.0" encoding="UTF-8"?>
                <testsuite name="co.x.PagoTest" tests="4">
                  <properties><property name="java.version" value="17"/></properties>
                  <testcase name="paga" classname="co.x.PagoTest" time="0.25"><system-out>hola</system-out></testcase>
                  <testcase name="falla" classname="co.x.PagoTest" time="1">
                    <failure message="esperaba 1&#10;detalle" type="AssertionError">traza</failure>
                    <rerunFailure message="otra vez"><stackTrace>t</stackTrace></rerunFailure>
                  </testcase>
                  <testcase name="intermitente" classname="co.x.PagoTest" time="0.5">
                    <flakyFailure message="timeout"><stackTrace>t</stackTrace><system-out/></flakyFailure>
                  </testcase>
                  <testcase name="pendiente" classname="co.x.PagoTest" time="0"><skipped/></testcase>
                </testsuite>""");
        assertThat(casos).containsExactly(
                new CasoPrueba("co.x.PagoTest", "paga", Estado.PASO, 250L, null),
                new CasoPrueba("co.x.PagoTest", "falla", Estado.FALLO, 1000L, "esperaba 1"),
                new CasoPrueba("co.x.PagoTest", "intermitente", Estado.PASO_AL_REINTENTAR, 500L, "timeout"),
                new CasoPrueba("co.x.PagoTest", "pendiente", Estado.OMITIDA, 0L, null));
    }

    @Test
    void sinClaseUsaLaSuiteMasCercana() {
        List<CasoPrueba> casos = leer("""
                <testsuites><testsuite name="fuera"><testsuite name="dentro"><testcase name="a"/></testsuite>
                <testcase name="b"/></testsuite></testsuites>""");
        assertThat(casos).extracting(CasoPrueba::clase).containsExactly("dentro", "fuera");
        assertThat(casos).extracting(CasoPrueba::milis).containsOnlyNulls();
    }

    @Test
    void sinMensajeUsaLaPrimeraLineaDelTextoOElTipo() {
        List<CasoPrueba> casos = leer("""
                <testsuite name="s"><testcase name="a"><failure type="T"><![CDATA[
                   AssertionError: 1 < 2
                   at x]]></failure></testcase>
                <testcase name="b"><error type="NullPointerException"/></testcase></testsuite>""");
        assertThat(casos).extracting(CasoPrueba::mensaje)
                .containsExactly("AssertionError: 1 < 2", "NullPointerException");
        assertThat(casos).extracting(CasoPrueba::estado).containsOnly(Estado.FALLO);
    }

    @Test
    void recortaTextosLargosSinPartirEmojis() {
        String nombre = "x".repeat(LectorJUnit.MAX_NOMBRE - 1) + "🚀";
        CasoPrueba caso = leer("<testsuite name='s'><testcase name='" + nombre + "'/></testsuite>").get(0);
        assertThat(caso.nombre()).isEqualTo("x".repeat(LectorJUnit.MAX_NOMBRE - 1));
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', nullValues = "null", value = {
            "0.0014 | 1", "0,25 | 250", "0,250 | 250", "1,234.5 | 1234500", "1,234,567 | null", "2,5 | 2500",
            "1.2E-1 | 120", "-1 | null", "NaN | null", "1E999999999 | null", "'' | null" })
    void convierteLaDuracionAMilisegundos(String segundos, Long milis) {
        assertThat(LectorJUnit.milis(segundos)).isEqualTo(milis);
    }

    @Test
    void otroTipoDeXmlSeDistingueDeUnReporte() {
        assertThat(lector.leer("c.xml", bytes("<coverage/>"))).isEmpty();
    }

    @Test
    void rechazaXmlRoto() {
        assertThatThrownBy(() -> leer("<testsuite><testcase></testsuite>"))
                .isInstanceOf(ReporteInvalidoException.class).hasMessageContaining("bien formado");
    }

    @Test
    void noAceptaEntidadesExternas() {
        assertThatThrownBy(() -> leer("""
                <!DOCTYPE testsuite [<!ENTITY x SYSTEM "file:///etc/passwd">]>
                <testsuite name="s"><testcase name="a"><failure>&x;</failure></testcase></testsuite>"""))
                .isInstanceOf(ReporteInvalidoException.class).hasMessageContaining("DOCTYPE");
    }

    private List<CasoPrueba> leer(String xml) {
        return lector.leer("reporte.xml", bytes(xml)).orElseThrow();
    }

    private static byte[] bytes(String texto) {
        return texto.getBytes(StandardCharsets.UTF_8);
    }
}
