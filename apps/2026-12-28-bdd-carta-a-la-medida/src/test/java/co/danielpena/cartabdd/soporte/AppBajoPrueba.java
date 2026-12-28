package co.danielpena.cartabdd.soporte;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.File;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Dirección de la app. Sin {@code -Dapp.url}, la compila y la sirve una sola vez por ejecución. */
public final class AppBajoPrueba {

  private static final Map<String, String> TIPOS =
      Map.of("html", "text/html; charset=utf-8", "js", "text/javascript", "css", "text/css");

  private static String url;

  private AppBajoPrueba() {}

  public static synchronized String url() {
    if (url == null) {
      String externa = System.getProperty("app.url", "");
      url = externa.isBlank() ? servir(compilar()) : externa;
    }
    return url;
  }

  private static Path compilar() {
    Path proyecto = Path.of(System.getProperty("app.proyecto")).toAbsolutePath().normalize();
    // Siempre se recompila: probar un dist viejo daría resultados que no corresponden al código.
    if (!Files.isDirectory(proyecto.resolve("node_modules"))) npm(proyecto, "ci");
    npm(proyecto, "run", "build");
    return proyecto.resolve("dist/carta-a-la-medida/browser");
  }

  private static void npm(Path proyecto, String... argumentos) {
    boolean windows = System.getProperty("os.name").startsWith("Windows");
    var comando = new ArrayList<>(List.of(windows ? "npm.cmd" : "npm"));
    comando.addAll(List.of(argumentos));
    File registro = new File("target/app-build.log");
    try {
      int codigo =
          new ProcessBuilder(comando)
              .directory(proyecto.toFile())
              .redirectErrorStream(true)
              .redirectOutput(ProcessBuilder.Redirect.appendTo(registro))
              .start()
              .waitFor();
      if (codigo != 0) {
        throw new IllegalStateException(
            String.join(" ", comando) + " terminó con código " + codigo + ". Revisa " + registro);
      }
    } catch (IOException e) {
      throw new IllegalStateException("No se pudo ejecutar npm. ¿Está instalado Node.js 22?", e);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new IllegalStateException("Compilación interrumpida", e);
    }
  }

  private static String servir(Path raiz) {
    try {
      // Puerto 0: el sistema asigna uno libre.
      var servidor =
          HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
      servidor.createContext("/", intercambio -> responder(raiz, intercambio));
      servidor.start();
      Runtime.getRuntime().addShutdownHook(new Thread(() -> servidor.stop(0)));
      // "localhost" y no la IP: es la forma que el navegador muestra y trata como origen seguro.
      return "http://localhost:" + servidor.getAddress().getPort();
    } catch (IOException e) {
      throw new IllegalStateException("No se pudo servir la app", e);
    }
  }

  private static void responder(Path raiz, HttpExchange intercambio) throws IOException {
    try (intercambio) {
      String ruta = intercambio.getRequestURI().getPath();
      Path archivo = raiz.resolve(ruta.equals("/") ? "index.html" : ruta.substring(1)).normalize();
      if (!archivo.startsWith(raiz) || !Files.isRegularFile(archivo)) {
        intercambio.sendResponseHeaders(404, -1);
        return;
      }
      byte[] cuerpo = Files.readAllBytes(archivo);
      String nombre = archivo.getFileName().toString();
      String extension = nombre.substring(nombre.lastIndexOf('.') + 1);
      intercambio
          .getResponseHeaders()
          .set("Content-Type", TIPOS.getOrDefault(extension, "application/octet-stream"));
      intercambio.sendResponseHeaders(200, cuerpo.length);
      intercambio.getResponseBody().write(cuerpo);
    }
  }
}
