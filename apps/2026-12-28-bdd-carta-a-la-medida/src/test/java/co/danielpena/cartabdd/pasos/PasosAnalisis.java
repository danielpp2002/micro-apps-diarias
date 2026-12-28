package co.danielpena.cartabdd.pasos;

import static org.assertj.core.api.Assertions.assertThat;

import co.danielpena.cartabdd.pagina.PaginaCarta;
import co.danielpena.cartabdd.soporte.Navegador;
import io.cucumber.java.es.Entonces;
import java.util.Arrays;
import java.util.List;

/** La sección "Cuánto cumples". */
public class PasosAnalisis {

  private final Navegador navegador;
  private final PaginaCarta pagina;

  public PasosAnalisis(Navegador navegador, PaginaCarta pagina) {
    this.navegador = navegador;
    this.pagina = pagina;
  }

  @Entonces("cumplo {string}")
  public void cumplo(String esperados) {
    navegador.hastaQue(
        () -> assertThat(pagina.requisitosQueCumple()).as("Cumples").isEqualTo(lista(esperados)));
  }

  @Entonces("me falta {string}")
  public void meFalta(String esperados) {
    navegador.hastaQue(
        () -> assertThat(pagina.requisitosQueFaltan()).as("Te falta").isEqualTo(lista(esperados)));
  }

  @Entonces("mi cobertura es del {int} %")
  public void miCobertura(int esperada) {
    navegador.hastaQue(() -> assertThat(pagina.porcentaje()).isEqualTo(esperada + " %"));
  }

  @Entonces("no se muestra ningún porcentaje")
  public void sinPorcentaje() {
    navegador.hastaQue(() -> assertThat(pagina.porcentaje()).isEmpty());
  }

  @Entonces("la app indica {string}")
  public void laAppIndica(String esperado) {
    navegador.hastaQue(() -> assertThat(pagina.experiencia()).isEqualTo(esperado));
  }

  @Entonces("la app no menciona años de experiencia")
  public void sinExperiencia() {
    navegador.hastaQue(() -> assertThat(pagina.experiencia()).isEmpty());
  }

  private static List<String> lista(String texto) {
    return Arrays.asList(texto.split(", "));
  }
}
