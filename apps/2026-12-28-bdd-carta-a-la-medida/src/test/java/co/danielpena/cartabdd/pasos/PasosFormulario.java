package co.danielpena.cartabdd.pasos;

import static org.assertj.core.api.Assertions.assertThat;

import co.danielpena.cartabdd.pagina.PaginaCarta;
import co.danielpena.cartabdd.soporte.Navegador;
import io.cucumber.datatable.DataTable;
import io.cucumber.java.es.Cuando;
import io.cucumber.java.es.Dado;
import io.cucumber.java.es.Entonces;
import org.openqa.selenium.Keys;

/** Lo que la persona escribe y guarda. */
public class PasosFormulario {

  private static final String CLAVE_PERFIL = "carta-a-la-medida.perfil";

  private final Navegador navegador;
  private final PaginaCarta pagina;

  public PasosFormulario(Navegador navegador, PaginaCarta pagina) {
    this.navegador = navegador;
    this.pagina = pagina;
  }

  @Dado("que abro la aplicación")
  public void abro() {
    pagina.abrir();
  }

  @Dado("que el perfil guardado en el navegador es {string}")
  public void perfilGuardado(String contenido) {
    pagina.abrir();
    navegador
        .driver()
        .executeScript(
            "localStorage.setItem(arguments[0], arguments[1])", CLAVE_PERFIL, contenido);
    pagina.abrir();
  }

  @Dado("(que )mi perfil es:")
  public void miPerfilEs(DataTable tabla) {
    tabla.asMap().forEach(pagina::escribir);
  }

  @Dado("(que )mis logros son:")
  public void misLogrosSon(String logros) {
    pagina.escribir("Logros o proyectos, uno por línea", logros);
  }

  @Cuando("pego la vacante:")
  public void pegoLaVacante(String texto) {
    pagina.escribir("Texto de la vacante", texto);
  }

  @Cuando("pego la vacante {string}")
  public void pegoLaVacanteCorta(String texto) {
    pagina.escribir("Texto de la vacante", texto);
  }

  @Cuando("escribo {string} en {string}")
  public void escribo(String texto, String etiqueta) {
    pagina.escribir(etiqueta, texto);
  }

  @Cuando("salgo del campo {string}")
  public void salgoDelCampo(String etiqueta) {
    pagina.salirDelCampo(etiqueta);
  }

  @Cuando("pulso {string}")
  public void pulso(String boton) {
    pagina.pulsar(boton);
  }

  @Cuando("recargo la página")
  public void recargo() {
    pagina.abrir();
  }

  @Cuando("uso solo el teclado para llegar a {string} y pulsarlo")
  public void usoElTeclado(String boton) {
    pagina.teclear(Keys.TAB);
    assertThat(pagina.elementoConFoco()).isEqualTo(boton);
    pagina.teclear(Keys.ENTER);
  }

  @Entonces("el campo {string} contiene {string}")
  public void elCampoContiene(String etiqueta, String esperado) {
    navegador.hastaQue(() -> assertThat(pagina.valor(etiqueta)).as(etiqueta).isEqualTo(esperado));
  }

  @Entonces("el campo {string} se marca como inválido con el mensaje {string}")
  public void campoInvalido(String etiqueta, String mensaje) {
    navegador.hastaQue(
        () -> {
          assertThat(pagina.marcadoComoInvalido(etiqueta)).as(etiqueta + " inválido").isTrue();
          assertThat(pagina.textoVisible()).contains(mensaje);
        });
  }

  @Entonces("la página cabe a lo ancho de la pantalla")
  public void cabe() {
    assertThat(pagina.desborde()).as("píxeles de desborde horizontal").isZero();
  }
}
