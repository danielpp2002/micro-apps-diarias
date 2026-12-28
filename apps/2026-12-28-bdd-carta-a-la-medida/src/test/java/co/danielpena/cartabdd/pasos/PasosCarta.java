package co.danielpena.cartabdd.pasos;

import static org.assertj.core.api.Assertions.assertThat;

import co.danielpena.cartabdd.pagina.PaginaCarta;
import co.danielpena.cartabdd.soporte.Navegador;
import io.cucumber.java.es.Cuando;
import io.cucumber.java.es.Dado;
import io.cucumber.java.es.Entonces;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Map;
import java.util.stream.Collectors;

/** La carta: redactarla, editarla y sacarla de la app. */
public class PasosCarta {

  private final Navegador navegador;
  private final PaginaCarta pagina;

  public PasosCarta(Navegador navegador, PaginaCarta pagina) {
    this.navegador = navegador;
    this.pagina = pagina;
  }

  @Cuando("elijo el tono {string}")
  public void elijoElTono(String tono) {
    pagina.elegir(tono);
  }

  @Cuando("pido reconocer los requisitos que me faltan")
  public void pidoReconocer() {
    pagina.elegir("Reconocer los requisitos obligatorios que me faltan");
  }

  @Cuando("agrego {string} al final de la carta")
  public void agrego(String texto) {
    pagina.agregarAlFinal("Texto de la carta", texto);
  }

  @Dado("que el navegador {word} copiar al portapapeles")
  public void portapapeles(String permiso) {
    navegador.permitirCopiar(
        switch (permiso) {
          case "permite" -> true;
          case "bloquea" -> false;
          default -> throw new IllegalArgumentException("Usa permite o bloquea, no " + permiso);
        });
  }

  @Entonces("la carta es:")
  public void laCartaEs(String esperada) {
    navegador.hastaQue(() -> assertThat(pagina.carta()).isEqualTo(esperada));
  }

  @Entonces("la carta dice {string}")
  public void laCartaDice(String fragmento) {
    navegador.hastaQue(() -> assertThat(pagina.carta()).contains(fragmento));
  }

  @Entonces("la carta no dice {string}")
  public void laCartaNoDice(String fragmento) {
    navegador.hastaQue(
        () -> assertThat(pagina.carta()).isNotBlank().doesNotContainIgnoringCase(fragmento));
  }

  @Entonces("la carta empieza por {string}")
  public void empiezaPor(String inicio) {
    navegador.hastaQue(() -> assertThat(pagina.carta()).startsWith(inicio));
  }

  @Entonces("la carta termina en {string}")
  public void terminaEn(String fin) {
    navegador.hastaQue(() -> assertThat(pagina.carta()).endsWith(fin));
  }

  @Entonces("veo el mensaje {string}")
  public void veoElMensaje(String esperado) {
    navegador.hastaQue(() -> assertThat(pagina.mensaje()).isEqualTo(esperado));
  }

  @Entonces("la app {word} volver a la versión generada")
  public void ofreceVolver(String accion) {
    boolean esperado = accion.equals("ofrece");
    navegador.hastaQue(
        () -> assertThat(pagina.hayBoton("Volver a la generada")).isEqualTo(esperado));
  }

  @Entonces("el portapapeles tiene la misma carta que veo")
  public void portapapelesIgual() {
    assertThat(navegador.portapapeles()).isNotBlank().isEqualTo(pagina.carta());
  }

  @Entonces("el correo va dirigido a {string} con asunto {string}")
  public void correoDirigido(String destinatario, String asunto) {
    navegador.hastaQue(
        () -> {
          assertThat(pagina.enlaceDeCorreo()).startsWith("mailto:" + destinatario + "?");
          assertThat(parametrosDelCorreo()).containsEntry("subject", asunto);
        });
  }

  @Entonces("el cuerpo del correo es la carta que veo")
  public void cuerpoDelCorreo() {
    // RFC 6068: en mailto los saltos de línea van como CRLF.
    navegador.hastaQue(
        () ->
            assertThat(parametrosDelCorreo())
                .containsEntry("body", pagina.carta().replace("\n", "\r\n")));
  }

  private Map<String, String> parametrosDelCorreo() {
    String enlace = pagina.enlaceDeCorreo();
    return Arrays.stream(enlace.substring(enlace.indexOf('?') + 1).split("&"))
        .map(p -> p.split("=", 2))
        .collect(Collectors.toMap(p -> p[0], p -> decodificar(p[1])));
  }

  private static String decodificar(String valor) {
    // En mailto el "+" es literal; URLDecoder lo volvería espacio.
    return URLDecoder.decode(valor.replace("+", "%2B"), StandardCharsets.UTF_8);
  }
}
