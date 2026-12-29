package co.danielpena.parqueadero.runt;

import java.text.Normalizer;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Lee el texto que la persona copia de la consulta ciudadana del RUNT (Ctrl+A, Ctrl+C) y extrae los datos.
 * Es gratis y no salta el captcha: la persona hace la consulta y nos pega su propio resultado.
 *
 * <p>Es tolerante al formato: busca etiquetas ("Marca", "Línea"...) con el valor en la misma línea o en la
 * siguiente, y en las secciones de SOAT y revisión técnico-mecánica toma la fecha más lejana, que es la de
 * fin de vigencia.</p>
 */
public final class LectorTextoRunt {

    private static final Pattern FECHA = Pattern.compile("\\b(\\d{1,2})[/-](\\d{1,2})[/-](\\d{4})\\b|\\b(\\d{4})-(\\d{2})-(\\d{2})\\b");
    private static final Pattern PLACA = Pattern.compile("\\b([A-Z]{3}\\s?-?\\d{3}|[A-Z]{3}\\s?-?\\d{2}[A-Z])\\b");
    private static final Pattern INICIO_SOAT = Pattern.compile("\\bSOAT\\b|POLIZA SOAT|SEGURO OBLIGATORIO");
    private static final Pattern INICIO_RTM = Pattern.compile("TECNICO ?-? ?MECANICA|TECNOMECANICA|\\bRTM\\b|REVISION TECNICO");
    private static final Pattern FIN_SECCION = Pattern.compile(
            "POLIZA(S)? DE RESPONSABILIDAD|RESPONSABILIDAD CIVIL|LIMITACIONES|GARANTIAS|BLINDAJE|CERTIFICADO|TARJETA DE OPERACION|"
                    + "SOLICITUDES|DATOS TECNICOS|GRAVAMEN|PERMISO|INFORMACION GENERAL|DATOS GENERALES");

    private LectorTextoRunt() {
    }

    public record Lectura(DatosRunt datos, String placaEncontrada, List<String> avisos) {
    }

    public static Lectura leer(String texto) {
        if (texto == null || texto.isBlank()) {
            throw new ConsultaRuntException("Pega el texto de la consulta del RUNT", true);
        }
        List<String> lineas = Arrays.stream(texto.split("\\R"))
                .map(String::strip)
                .filter(l -> !l.isEmpty())
                .toList();
        List<String> norm = lineas.stream().map(LectorTextoRunt::normalizar).toList();

        DatosRunt datos = new DatosRunt(
                valor(lineas, norm, "MARCA"),
                valor(lineas, norm, "LINEA"),
                entero(valor(lineas, norm, "MODELO")),
                valor(lineas, norm, "COLOR"),
                valor(lineas, norm, "TIPO DE SERVICIO", "SERVICIO"),
                valor(lineas, norm, "CLASE DE VEHICULO", "CLASE"),
                valor(lineas, norm, "ESTADO DEL VEHICULO"),
                ultimaFechaDeSeccion(norm, INICIO_SOAT),
                ultimaFechaDeSeccion(norm, INICIO_RTM));

        String placa = null;
        for (int i = 0; i < norm.size() && placa == null; i++) {
            String l = norm.get(i);
            if (l.startsWith("PLACA") || l.contains("NRO. PLACA") || l.contains("NO. PLACA")) {
                String resto = l.replaceFirst("^[^:]*PLACA[^A-Z0-9]*", "");
                String candidato = resto.isEmpty() && i + 1 < norm.size() ? norm.get(i + 1) : resto;
                Matcher m = PLACA.matcher(candidato);
                if (m.lookingAt()) {
                    placa = m.group(1).replaceAll("[^A-Z0-9]", "");
                }
            }
        }

        List<String> avisos = new ArrayList<>();
        if (datos.marca() == null && datos.soatVence() == null) {
            throw new ConsultaRuntException(
                    "No encontramos datos del vehículo en el texto. Copia toda la página del resultado del RUNT (Ctrl+A y Ctrl+C) y pégala aquí.", true);
        }
        if (datos.soatVence() == null) {
            avisos.add("No encontramos la fecha del SOAT. Abre la pestaña SOAT en el RUNT antes de copiar, o escríbela a mano.");
        }
        if (datos.tecnomecanicaVence() == null) {
            avisos.add("No encontramos la revisión técnico-mecánica. Si el vehículo es nuevo puede estar exenta.");
        }
        return new Lectura(datos, placa, avisos);
    }

    /** Busca "ETIQUETA: valor", "ETIQUETA<tab>valor" o la etiqueta sola con el valor en la línea siguiente. */
    private static String valor(List<String> lineas, List<String> norm, String... etiquetas) {
        for (String etiqueta : etiquetas) {
            for (int i = 0; i < norm.size(); i++) {
                String n = norm.get(i);
                if (!n.startsWith(etiqueta)) {
                    continue;
                }
                String resto = n.substring(etiqueta.length());
                if (!resto.isEmpty() && Character.isLetterOrDigit(resto.charAt(0))) {
                    continue; // "MARCADO" no es "MARCA"
                }
                String original = lineas.get(i);
                String enLinea = original.length() > etiqueta.length()
                        ? original.substring(etiqueta.length()).replaceFirst("^[\\s:.\\-\\t]+", "").strip()
                        : "";
                if (!enLinea.isEmpty()) {
                    return enLinea;
                }
                if (i + 1 < lineas.size() && !esEtiqueta(norm.get(i + 1))) {
                    return lineas.get(i + 1).strip();
                }
            }
        }
        return null;
    }

    private static final Pattern ETIQUETA = Pattern.compile(
            "^(NRO\\.? |NO\\.? |NUMERO DE )?(PLACA|LICENCIA DE TRANSITO|ESTADO DEL VEHICULO|TIPO DE SERVICIO|CLASE DE VEHICULO|"
                    + "MARCA|LINEA|MODELO|COLOR|SERIE|MOTOR|CHASIS|VIN|CILINDRAJE|TIPO DE CARROCERIA|TIPO COMBUSTIBLE|"
                    + "FECHA DE MATRICULA INICIAL|AUTORIDAD DE TRANSITO|GRAVAMENES A LA PROPIEDAD|CLASICO O ANTIGUO|"
                    + "REPOTENCIADO|REGRABACION MOTOR|REGRABACION CHASIS|REGRABACION SERIE|REGRABACION VIN|"
                    + "VEHICULO ENSENANZA|ES REGRABADO)\\s*:?$");

    private static boolean esEtiqueta(String n) {
        return ETIQUETA.matcher(n).matches();
    }

    private static LocalDate ultimaFechaDeSeccion(List<String> norm, Pattern inicio) {
        LocalDate mayor = null;
        boolean dentro = false;
        for (String l : norm) {
            if (inicio.matcher(l).find()) {
                dentro = true;
            } else if (dentro && (FIN_SECCION.matcher(l).find() || otraSeccion(l, inicio))) {
                dentro = false;
            }
            if (dentro) {
                Matcher m = FECHA.matcher(l);
                while (m.find()) {
                    LocalDate f = fecha(m);
                    if (f != null && (mayor == null || f.isAfter(mayor))) {
                        mayor = f;
                    }
                }
            }
        }
        return mayor;
    }

    private static boolean otraSeccion(String l, Pattern actual) {
        Pattern otra = actual == INICIO_SOAT ? INICIO_RTM : INICIO_SOAT;
        return otra.matcher(l).find();
    }

    private static LocalDate fecha(Matcher m) {
        try {
            if (m.group(1) != null) {
                return LocalDate.of(Integer.parseInt(m.group(3)), Integer.parseInt(m.group(2)), Integer.parseInt(m.group(1)));
            }
            return LocalDate.parse(m.group(4) + "-" + m.group(5) + "-" + m.group(6), DateTimeFormatter.ISO_LOCAL_DATE);
        } catch (RuntimeException e) {
            return null;
        }
    }

    private static Integer entero(String s) {
        if (s == null) {
            return null;
        }
        Matcher m = Pattern.compile("\\b(19|20)\\d{2}\\b").matcher(s);
        return m.find() ? Integer.valueOf(m.group()) : null;
    }

    static String normalizar(String s) {
        return Normalizer.normalize(s, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toUpperCase(Locale.ROOT)
                .replaceAll("[ \\t]+", " ")
                .strip();
    }
}
