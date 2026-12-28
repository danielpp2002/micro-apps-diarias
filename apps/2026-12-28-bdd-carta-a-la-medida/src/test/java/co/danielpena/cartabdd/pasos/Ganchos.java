package co.danielpena.cartabdd.pasos;

import static org.assertj.core.api.Assertions.assertThat;

import co.danielpena.cartabdd.soporte.Navegador;
import io.cucumber.java.After;
import io.cucumber.java.Before;
import io.cucumber.java.Scenario;

public class Ganchos {

  private final Navegador navegador;

  public Ganchos(Navegador navegador) {
    this.navegador = navegador;
  }

  @Before
  public void abrir(Scenario escenario) {
    navegador.abrir(escenario.getSourceTagNames().contains("@celular"));
  }

  // Los @After corren de mayor a menor orden: primero la evidencia, al final el cierre.
  @After(order = 3)
  public void guardarCaptura(Scenario escenario) {
    if (escenario.isFailed()) escenario.attach(navegador.captura(), "image/png", "pantalla");
  }

  @After(order = 2)
  public void sinErroresDeConsola() {
    assertThat(navegador.erroresDeConsola()).as("errores en la consola del navegador").isEmpty();
  }

  @After(order = 1)
  public void cerrar() {
    navegador.cerrar();
  }
}
