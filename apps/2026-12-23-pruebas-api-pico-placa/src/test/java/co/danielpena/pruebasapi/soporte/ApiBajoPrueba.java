package co.danielpena.pruebasapi.soporte;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import org.junit.jupiter.api.extension.ExtensionContext.Store.CloseableResource;

/**
 * La API que se está probando, siempre como un proceso aparte al que solo se llega por HTTP.
 * Con {@code -Dapi.url=...} usa una instancia que ya está arriba; si no, compila el proyecto vecino
 * (solo si cambió) y lo arranca en un puerto libre.
 */
final class ApiBajoPrueba implements CloseableResource {

    private static final Duration ESPERA_ARRANQUE = Duration.ofSeconds(60);
    private static final Duration ESPERA_COMPILACION = Duration.ofMinutes(5);
    private static final Pattern PUERTO = Pattern.compile("Tomcat started on port (\\d+)");

    private final String url;
    private final Process proceso;

    private ApiBajoPrueba(String url, Process proceso) {
        this.url = url;
        this.proceso = proceso;
    }

    static ApiBajoPrueba iniciar() {
        String externa = System.getProperty("api.url", "").strip();
        if (!externa.isEmpty()) {
            return new ApiBajoPrueba(externa.replaceAll("/+$", ""), null);
        }
        try {
            return arrancar(jarActualizado(Path.of(System.getProperty("api.proyecto")).normalize()));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Se interrumpió el arranque de la API", e);
        }
    }

    String url() {
        return url;
    }

    @Override
    public void close() throws InterruptedException {
        if (proceso != null) {
            detener(proceso);
        }
    }

    private static ApiBajoPrueba arrancar(Path jar) throws IOException, InterruptedException {
        Path registro = Files.createDirectories(Path.of("target")).resolve("api.log");
        String java = Path.of(System.getProperty("java.home"), "bin", "java").toString();
        // Puerto 0: el sistema asigna uno libre y se lee del registro, sin choques con otra app en el 8080.
        Process proceso = new ProcessBuilder(java, "-jar", jar.toString(), "--server.port=0")
                .redirectErrorStream(true)
                .redirectOutput(registro.toFile())
                .start();

        Instant limite = Instant.now().plus(ESPERA_ARRANQUE);
        while (proceso.isAlive() && Instant.now().isBefore(limite)) {
            Matcher puerto = PUERTO.matcher(Files.readString(registro));
            if (puerto.find()) {
                return new ApiBajoPrueba("http://localhost:" + puerto.group(1), proceso);
            }
            Thread.sleep(100);
        }
        detener(proceso);
        throw new IllegalStateException("La API no arrancó. Registro:\n" + Files.readString(registro));
    }

    private static Path jarActualizado(Path proyecto) throws IOException, InterruptedException {
        if (!Files.exists(proyecto.resolve("pom.xml"))) {
            throw new IllegalStateException("No encuentro la API en " + proyecto.toAbsolutePath()
                    + ". Clona el repositorio completo o usa -Dapi.url=http://...");
        }
        Path jar = proyecto.resolve("target/pico-placa-api-1.0.0.jar");
        if (!Files.exists(jar) || hayCambiosDespuesDe(jar, proyecto)) {
            compilar(proyecto);
        }
        return jar;
    }

    private static boolean hayCambiosDespuesDe(Path jar, Path proyecto) throws IOException {
        Instant fechaJar = Files.getLastModifiedTime(jar).toInstant();
        try (Stream<Path> fuentes = Files.walk(proyecto.resolve("src/main"))) {
            return Stream.concat(Stream.of(proyecto.resolve("pom.xml")), fuentes)
                    .anyMatch(archivo -> archivo.toFile().lastModified() > fechaJar.toEpochMilli());
        }
    }

    private static void compilar(Path proyecto) throws IOException, InterruptedException {
        boolean windows = System.getProperty("os.name").toLowerCase().contains("win");
        Path maven = Path.of(System.getProperty("maven.instalacion"), "bin", windows ? "mvn.cmd" : "mvn");
        Path registro = Files.createDirectories(Path.of("target")).resolve("compilacion-api.log");
        Process proceso = new ProcessBuilder(List.of(maven.toString(), "-B", "-q", "-DskipTests", "package"))
                .directory(proyecto.toFile())
                .redirectErrorStream(true)
                .redirectOutput(registro.toFile())
                .start();
        boolean termino = proceso.waitFor(ESPERA_COMPILACION.toSeconds(), TimeUnit.SECONDS);
        if (!termino) {
            detener(proceso);
        }
        if (!termino || proceso.exitValue() != 0) {
            throw new IllegalStateException("No se pudo compilar la API:\n" + Files.readString(registro));
        }
    }

    private static void detener(Process proceso) throws InterruptedException {
        proceso.destroy();
        if (!proceso.waitFor(10, TimeUnit.SECONDS)) {
            proceso.destroyForcibly();
        }
    }
}
