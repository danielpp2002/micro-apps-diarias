package co.danielpena.inestables.reporte;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

import org.junit.jupiter.api.Test;

import co.danielpena.inestables.reporte.LectorArchivos.Archivo;

class LectorArchivosTest {

    private final LectorArchivos lector = new LectorArchivos(new LectorJUnit());

    @Test
    void juntaVariosArchivosYUnZipIgnorandoLoQueNoEsReporte() throws IOException {
        byte[] zip = zip("a/TEST-B.xml", suite("b", ""), "a/cobertura.xml", "<coverage/>", "a/log.txt", "hola");
        assertThat(lector.leer(List.of(xml("A.xml", suite("a", "")), new Archivo("r.ZIP", zip))))
                .extracting(CasoPrueba::nombre).containsExactly("a", "b");
    }

    @Test
    void siUnaPruebaSeRepiteGanaElFalloYSumaElTiempo() {
        List<CasoPrueba> casos = lector.leer(List.of(
                xml("chrome.xml", suite("a", "")),
                xml("firefox.xml", suite("a", "<failure message='no'/>")),
                xml("safari.xml", suite("a", "<skipped/>"))));
        assertThat(casos).containsExactly(new CasoPrueba("s", "a", Estado.FALLO, 300L, "no"));
    }

    @Test
    void rechazaLoQueNoPuedeLeer() throws IOException {
        invalido(xml("r.txt", "x"), "debe ser .xml o .zip");
        invalido(xml("c.xml", "<coverage/>"), "no es un reporte JUnit");
        invalido(xml("v.xml", "<testsuites/>"), "ninguna prueba");
        invalido(xml("r.zip", "esto no es un zip"), "no es un .zip válido");
        invalido(new Archivo("r.zip", zip("x.txt", "nada")), "ninguna prueba");
    }

    @Test
    void frenaUnaBombaZipAunqueVengaEnUnArchivoIgnorado() throws IOException {
        ByteArrayOutputStream salida = new ByteArrayOutputStream();
        try (ZipOutputStream zip = new ZipOutputStream(salida)) {
            zip.putNextEntry(new ZipEntry("grande.txt"));
            byte[] mega = new byte[1024 * 1024];
            for (int i = 0; i <= LectorArchivos.MAX_BYTES / mega.length; i++) {
                zip.write(mega);
            }
        }
        assertThat(salida.size()).isLessThan(100 * 1024);
        invalido(new Archivo("bomba.zip", salida.toByteArray()), "demasiado grande");
    }

    private void invalido(Archivo archivo, String mensaje) {
        assertThatThrownBy(() -> lector.leer(List.of(archivo)))
                .isInstanceOf(ReporteInvalidoException.class).hasMessageContaining(mensaje);
    }

    private static String suite(String prueba, String contenido) {
        return "<testsuite name='s'><testcase name='" + prueba + "' time='0.1'>" + contenido + "</testcase></testsuite>";
    }

    private static Archivo xml(String nombre, String contenido) {
        return new Archivo(nombre, contenido.getBytes(StandardCharsets.UTF_8));
    }

    private static byte[] zip(String... nombresYContenidos) throws IOException {
        ByteArrayOutputStream salida = new ByteArrayOutputStream();
        try (ZipOutputStream zip = new ZipOutputStream(salida)) {
            for (int i = 0; i < nombresYContenidos.length; i += 2) {
                zip.putNextEntry(new ZipEntry(nombresYContenidos[i]));
                zip.write(nombresYContenidos[i + 1].getBytes(StandardCharsets.UTF_8));
            }
        }
        return salida.toByteArray();
    }
}
