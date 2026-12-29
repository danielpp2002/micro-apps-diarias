package co.danielpena.inestables.reporte;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import org.springframework.stereotype.Component;

/** Junta en una sola ejecución los reportes que llegan como .xml sueltos o dentro de un .zip. */
@Component
public class LectorArchivos {

    /** Límites sobre lo descomprimido: un .zip de pocos KB puede ocupar gigas (bomba zip). */
    static final int MAX_BYTES = 50 * 1024 * 1024;
    static final int MAX_ENTRADAS = 5_000;

    public record Archivo(String nombre, byte[] contenido) {
    }

    private record Clave(String clase, String nombre) {
    }

    private final LectorJUnit lector;

    public LectorArchivos(LectorJUnit lector) {
        this.lector = lector;
    }

    public List<CasoPrueba> leer(List<Archivo> archivos) {
        Map<Clave, CasoPrueba> casos = new LinkedHashMap<>();
        for (Archivo archivo : archivos) {
            String nombre = archivo.nombre().toLowerCase(Locale.ROOT);
            if (nombre.endsWith(".zip")) {
                leerZip(archivo, casos);
            } else if (nombre.endsWith(".xml")) {
                agregar(casos, lector.leer(archivo.nombre(), archivo.contenido())
                        .orElseThrow(() -> new ReporteInvalidoException("'" + archivo.nombre()
                                + "' no es un reporte JUnit: debe empezar por <testsuites> o <testsuite>")));
            } else {
                throw new ReporteInvalidoException("'" + archivo.nombre() + "' debe ser .xml o .zip");
            }
        }
        if (casos.isEmpty()) {
            throw new ReporteInvalidoException("Los archivos no contienen ninguna prueba");
        }
        return List.copyOf(casos.values());
    }

    private void leerZip(Archivo archivo, Map<Clave, CasoPrueba> casos) {
        int disponibles = MAX_BYTES;
        int entradas = 0;
        try (ZipInputStream zip = new ZipInputStream(new ByteArrayInputStream(archivo.contenido()))) {
            for (ZipEntry entrada = zip.getNextEntry(); entrada != null; entrada = zip.getNextEntry()) {
                if (++entradas > MAX_ENTRADAS) {
                    throw new ReporteInvalidoException("'" + archivo.nombre() + "' tiene demasiados archivos");
                }
                // Se lee toda entrada, también las ignoradas: saltarlas igual las descomprime.
                byte[] contenido = zip.readNBytes(disponibles + 1);
                disponibles -= contenido.length;
                if (disponibles < 0) {
                    throw new ReporteInvalidoException("'" + archivo.nombre() + "' es demasiado grande al descomprimirlo");
                }
                if (!entrada.isDirectory() && entrada.getName().toLowerCase(Locale.ROOT).endsWith(".xml")) {
                    // Una carpeta de resultados puede traer otros XML (cobertura, checkstyle): se ignoran.
                    lector.leer(entrada.getName(), contenido).ifPresent(leidos -> agregar(casos, leidos));
                }
            }
        } catch (IOException | IllegalArgumentException e) {
            throw new ReporteInvalidoException("'" + archivo.nombre() + "' no es un .zip válido");
        }
        if (entradas == 0) {
            throw new ReporteInvalidoException("'" + archivo.nombre() + "' está vacío o no es un .zip válido");
        }
    }

    private static void agregar(Map<Clave, CasoPrueba> casos, List<CasoPrueba> nuevos) {
        nuevos.forEach(c -> casos.merge(new Clave(c.clase(), c.nombre()), c, CasoPrueba::unir));
    }
}
