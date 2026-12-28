package co.danielpena.cartabdd.pagina;

import co.danielpena.cartabdd.soporte.AppBajoPrueba;
import co.danielpena.cartabdd.soporte.Navegador;
import java.util.List;
import org.openqa.selenium.By;
import org.openqa.selenium.Keys;
import org.openqa.selenium.WebElement;

/**
 * La única clase que conoce el HTML. Ubica cada cosa por el texto que ve la persona (etiquetas y
 * botones), no por clases CSS ni por nombres internos de Angular.
 */
public final class PaginaCarta {

  private final Navegador navegador;

  public PaginaCarta(Navegador navegador) {
    this.navegador = navegador;
  }

  public void abrir() {
    navegador.driver().get(AppBajoPrueba.url());
    navegador.hastaQue(
        () -> {
          if (todos(By.tagName("main")).isEmpty()) throw new AssertionError("La app no cargó");
        });
    navegador.esperarPintado();
  }

  public void escribir(String etiqueta, String texto) {
    WebElement campo = campo(etiqueta);
    campo.clear();
    campo.sendKeys(texto);
    navegador.esperarPintado();
  }

  public void agregarAlFinal(String etiqueta, String texto) {
    campo(etiqueta).sendKeys(Keys.chord(Keys.CONTROL, Keys.END), texto);
    navegador.esperarPintado();
  }

  public void salirDelCampo(String etiqueta) {
    campo(etiqueta).sendKeys(Keys.TAB);
    navegador.esperarPintado();
  }

  public String valor(String etiqueta) {
    return campo(etiqueta).getDomProperty("value");
  }

  public boolean marcadoComoInvalido(String etiqueta) {
    return "true".equals(campo(etiqueta).getDomAttribute("aria-invalid"));
  }

  public String carta() {
    return valor("Texto de la carta");
  }

  public void elegir(String opcion) {
    campo(opcion).click();
    navegador.esperarPintado();
  }

  public void pulsar(String boton) {
    uno(By.xpath("//button[normalize-space()='" + boton + "']")).click();
    navegador.esperarPintado();
  }

  public boolean hayBoton(String boton) {
    return !todos(By.xpath("//button[normalize-space()='" + boton + "']")).isEmpty();
  }

  public String porcentaje() {
    return textoSiExiste(By.cssSelector("[data-testid=porcentaje]"));
  }

  public String experiencia() {
    return textoSiExiste(By.cssSelector("[data-testid=experiencia]"));
  }

  public String mensaje() {
    return textoSiExiste(By.cssSelector("[role=status]"));
  }

  public String textoVisible() {
    return uno(By.tagName("body")).getText();
  }

  public List<String> requisitosQueCumple() {
    return lista("Requisitos que cumples");
  }

  public List<String> requisitosQueFaltan() {
    return lista("Requisitos que te faltan");
  }

  public String enlaceDeCorreo() {
    return uno(By.linkText("Abrir en mi correo")).getDomAttribute("href");
  }

  public String elementoConFoco() {
    return navegador.driver().switchTo().activeElement().getText().trim();
  }

  public void teclear(CharSequence... teclas) {
    navegador.driver().switchTo().activeElement().sendKeys(teclas);
    navegador.esperarPintado();
  }

  /** Píxeles que el contenido se sale del ancho de la pantalla. */
  public long desborde() {
    return (Long)
        navegador
            .driver()
            .executeScript(
                "const d = document.documentElement; return d.scrollWidth - d.clientWidth;");
  }

  private List<String> lista(String nombre) {
    return todos(By.xpath("//ul[@aria-label='" + nombre + "']/li")).stream()
        .map(li -> li.getText().replaceAll("\\s+", " ").trim())
        .toList();
  }

  private String textoSiExiste(By selector) {
    return todos(selector).stream().findFirst().map(WebElement::getText).orElse("").trim();
  }

  private WebElement campo(String etiqueta) {
    // Compara solo el texto propio de la etiqueta: "Correo" no debe hallar "Correo breve".
    return uno(
        By.xpath(
            "//label[text()[normalize-space()='"
                + etiqueta
                + "']]//*[self::input or self::textarea]"));
  }

  private WebElement uno(By selector) {
    return navegador.driver().findElement(selector);
  }

  private List<WebElement> todos(By selector) {
    return navegador.driver().findElements(selector);
  }
}
