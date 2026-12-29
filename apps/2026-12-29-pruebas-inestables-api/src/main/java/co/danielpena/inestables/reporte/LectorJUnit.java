package co.danielpena.inestables.reporte;

import java.io.ByteArrayInputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Optional;
import java.util.regex.Pattern;

import javax.xml.stream.XMLInputFactory;
import javax.xml.stream.XMLStreamConstants;
import javax.xml.stream.XMLStreamException;
import javax.xml.stream.XMLStreamReader;

import org.springframework.stereotype.Component;

/**
 * Lee el formato JUnit XML que generan Surefire, Gradle, pytest, Vitest, Playwright y otros.
 * El XML viene de afuera, así que no se aceptan DTD ni entidades externas (XXE).
 */
@Component
public class LectorJUnit {

    static final int MAX_NOMBRE = 500;
    static final int MAX_MENSAJE = 300;

    /** Surefire separa los miles con coma: "1,234.5" son 1234,5 segundos. */
    private static final Pattern CON_MILES = Pattern.compile("[1-9]\\d{0,2}(,\\d{3})+(\\.\\d+)?");
    private static final BigDecimal MAX_SEGUNDOS = BigDecimal.valueOf(1_000_000);

    private final XMLInputFactory fabrica;

    public LectorJUnit() {
        fabrica = XMLInputFactory.newFactory();
        fabrica.setProperty(XMLInputFactory.SUPPORT_DTD, false);
        fabrica.setProperty(XMLInputFactory.IS_SUPPORTING_EXTERNAL_ENTITIES, false);
    }

    /** Devuelve las pruebas del reporte, o vacío si es un XML válido de otro tipo. */
    public Optional<List<CasoPrueba>> leer(String archivo, byte[] contenido) {
        try {
            XMLStreamReader xml = fabrica.createXMLStreamReader(new ByteArrayInputStream(contenido));
            try {
                return leer(archivo, xml);
            } finally {
                xml.close();
            }
        } catch (XMLStreamException e) {
            throw new ReporteInvalidoException("'" + archivo + "' no es un XML bien formado");
        }
    }

    private Optional<List<CasoPrueba>> leer(String archivo, XMLStreamReader xml) throws XMLStreamException {
        List<CasoPrueba> casos = new ArrayList<>();
        Deque<String> suites = new ArrayDeque<>();
        boolean raiz = true;
        while (xml.hasNext()) {
            int evento = xml.next();
            if (evento == XMLStreamConstants.DTD) {
                throw new ReporteInvalidoException("'" + archivo + "' trae un DOCTYPE, que no se acepta por seguridad");
            }
            if (evento == XMLStreamConstants.START_ELEMENT) {
                String etiqueta = xml.getLocalName();
                if (raiz && !etiqueta.equals("testsuites") && !etiqueta.equals("testsuite")) {
                    return Optional.empty();
                }
                raiz = false;
                if (etiqueta.equals("testsuite")) {
                    suites.push(texto(xml.getAttributeValue(null, "name")));
                } else if (etiqueta.equals("testcase")) {
                    casos.add(leerCaso(xml, suites.isEmpty() ? "" : suites.peek()));
                }
            } else if (evento == XMLStreamConstants.END_ELEMENT && xml.getLocalName().equals("testsuite")) {
                suites.pop();
            }
        }
        return Optional.of(casos);
    }

    private static CasoPrueba leerCaso(XMLStreamReader xml, String suite) throws XMLStreamException {
        String clase = texto(xml.getAttributeValue(null, "classname"));
        if (clase.isEmpty()) {
            clase = suite.isEmpty() ? "(sin clase)" : suite;
        }
        String nombre = texto(xml.getAttributeValue(null, "name"));
        Long milis = milis(xml.getAttributeValue(null, "time"));

        boolean fallo = false;
        boolean reintento = false;
        boolean omitida = false;
        String mensaje = null;
        while (true) {
            int evento = xml.next();
            if (evento == XMLStreamConstants.END_ELEMENT) {
                break; // Los hijos se consumen completos, así que este cierre es el de testcase.
            }
            if (evento != XMLStreamConstants.START_ELEMENT) {
                continue;
            }
            switch (xml.getLocalName()) {
                case "failure", "error" -> {
                    fallo = true;
                    mensaje = mensajeError(xml);
                }
                // Surefire: falló al menos una vez, pero un reintento pasó.
                case "flakyFailure", "flakyError" -> {
                    reintento = true;
                    String error = mensajeError(xml);
                    mensaje = mensaje == null ? error : mensaje;
                }
                case "skipped" -> {
                    omitida = true;
                    contenido(xml);
                }
                default -> contenido(xml);
            }
        }
        Estado estado = fallo ? Estado.FALLO
                : reintento ? Estado.PASO_AL_REINTENTAR
                : omitida ? Estado.OMITIDA : Estado.PASO;
        return new CasoPrueba(recortar(clase, MAX_NOMBRE),
                recortar(nombre.isEmpty() ? "(sin nombre)" : nombre, MAX_NOMBRE), estado, milis, mensaje);
    }

    private static String mensajeError(XMLStreamReader xml) throws XMLStreamException {
        String mensaje = texto(xml.getAttributeValue(null, "message"));
        String tipo = texto(xml.getAttributeValue(null, "type"));
        String cuerpo = contenido(xml);
        String elegido = !mensaje.isEmpty() ? mensaje : !cuerpo.isBlank() ? cuerpo : tipo;
        return elegido.isBlank() ? null
                : recortar(elegido.strip().lines().findFirst().orElse("").strip(), MAX_MENSAJE);
    }

    /** Consume el elemento actual con todos sus hijos y devuelve su texto. */
    private static String contenido(XMLStreamReader xml) throws XMLStreamException {
        StringBuilder texto = new StringBuilder();
        for (int nivel = 1; nivel > 0; ) {
            switch (xml.next()) {
                case XMLStreamConstants.START_ELEMENT -> nivel++;
                case XMLStreamConstants.END_ELEMENT -> nivel--;
                case XMLStreamConstants.CHARACTERS, XMLStreamConstants.CDATA -> texto.append(xml.getText());
                default -> { }
            }
        }
        return texto.toString();
    }

    static Long milis(String segundos) {
        if (segundos == null || segundos.isBlank()) {
            return null;
        }
        String limpio = segundos.strip();
        limpio = CON_MILES.matcher(limpio).matches() ? limpio.replace(",", "") : limpio.replace(',', '.');
        try {
            BigDecimal valor = new BigDecimal(limpio);
            if (valor.signum() < 0 || valor.compareTo(MAX_SEGUNDOS) > 0) {
                return null;
            }
            return valor.movePointRight(3).setScale(0, RoundingMode.HALF_UP).longValueExact();
        } catch (ArithmeticException | NumberFormatException e) {
            return null; // Una duración ilegible no invalida el resultado de la prueba.
        }
    }

    private static String texto(String valor) {
        return valor == null ? "" : valor.strip();
    }

    private static String recortar(String texto, int maximo) {
        if (texto.length() <= maximo) {
            return texto;
        }
        int corte = Character.isHighSurrogate(texto.charAt(maximo - 1)) ? maximo - 1 : maximo;
        return texto.substring(0, corte);
    }
}
