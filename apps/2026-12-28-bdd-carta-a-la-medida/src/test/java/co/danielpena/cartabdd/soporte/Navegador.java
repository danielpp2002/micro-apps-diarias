package co.danielpena.cartabdd.soporte;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.logging.Level;
import org.openqa.selenium.OutputType;
import org.openqa.selenium.chrome.ChromeDriver;
import org.openqa.selenium.chrome.ChromeOptions;
import org.openqa.selenium.logging.LogEntry;
import org.openqa.selenium.logging.LogType;
import org.openqa.selenium.logging.LoggingPreferences;

/** Un Chrome nuevo por escenario, así ningún perfil guardado pasa de un escenario a otro. */
public final class Navegador {

  private static final Duration ESPERA = Duration.ofSeconds(3);

  private ChromeDriver driver;

  public void abrir(boolean celular) {
    var opciones = new ChromeOptions();
    if (!Boolean.getBoolean("visible")) opciones.addArguments("--headless=new");
    opciones.addArguments("--window-size=1280,1000", "--lang=es-CO");
    if (celular) {
      opciones.setExperimentalOption(
          "mobileEmulation",
          Map.of("deviceMetrics", Map.of("width", 360, "height", 740, "pixelRatio", 2.0)));
    }
    var registros = new LoggingPreferences();
    registros.enable(LogType.BROWSER, Level.ALL);
    opciones.setCapability(ChromeOptions.LOGGING_PREFS, registros);

    // Para contenedores: otro binario o argumentos como --no-sandbox, sin tocar el código.
    String binario = System.getenv("CHROME_BINARIO");
    if (binario != null) opciones.setBinary(binario);
    String argumentos = System.getenv("CHROME_ARGUMENTOS");
    if (argumentos != null) opciones.addArguments(argumentos.trim().split("\\s+"));

    driver = new ChromeDriver(opciones);
  }

  public ChromeDriver driver() {
    return driver;
  }

  public void cerrar() {
    if (driver != null) driver.quit();
  }

  public byte[] captura() {
    return driver.getScreenshotAs(OutputType.BYTES);
  }

  public List<String> erroresDeConsola() {
    return driver.manage().logs().get(LogType.BROWSER).getAll().stream()
        .filter(e -> e.getLevel().intValue() >= Level.SEVERE.intValue())
        .map(LogEntry::getMessage)
        .toList();
  }

  /**
   * Espera a que Angular pinte lo pendiente. Sin esto, verificar que algo NO aparece podría pasar
   * solo porque la pantalla todavía muestra el estado anterior.
   */
  public void esperarPintado() {
    driver.executeAsyncScript(
        "const fin = arguments[0]; requestAnimationFrame(() => requestAnimationFrame(() => fin()));");
  }

  /** Repite la verificación hasta que se cumpla; si se acaba el tiempo, lanza el último fallo. */
  public void hastaQue(Runnable verificacion) {
    long limite = System.nanoTime() + ESPERA.toNanos();
    while (true) {
      try {
        verificacion.run();
        return;
      } catch (AssertionError e) {
        if (System.nanoTime() > limite) throw e;
        esperarPintado();
      }
    }
  }

  /** Cambia el permiso para escribir en el portapapeles y permite leerlo desde la prueba. */
  public void permitirCopiar(boolean permitido) {
    permiso("clipboard-write", permitido);
    permiso("clipboard-read", true);
  }

  private void permiso(String nombre, boolean permitido) {
    driver.executeCdpCommand(
        "Browser.setPermission",
        Map.of(
            "origin", AppBajoPrueba.url(),
            "permission", Map.of("name", nombre),
            "setting", permitido ? "granted" : "denied"));
  }

  public String portapapeles() {
    Object texto =
        driver.executeAsyncScript(
            "const fin = arguments[0];"
                + "navigator.clipboard.readText().then(fin, (e) => fin({ error: String(e) }));");
    assertThat(texto).as("lectura del portapapeles").isInstanceOf(String.class);
    return (String) texto;
  }
}
