package co.danielpena.validador.service;

import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Pattern;

@Service
public class ValidadorService {

    /** Pesos de la DIAN para el dígito de verificación, aplicados de derecha a izquierda. */
    private static final int[] PESOS_NIT = {3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71};

    private static final Pattern PLACA_CARRO = Pattern.compile("^[A-Z]{3}\\d{3}$");
    private static final Pattern PLACA_MOTO = Pattern.compile("^[A-Z]{3}\\d{2}[A-Z]$");
    private static final Pattern PLACA_REMOLQUE = Pattern.compile("^R\\d{5}$");

    /** Calcula el dígito de verificación (DV) de un NIT según el algoritmo módulo 11 de la DIAN. */
    public int calcularDigitoVerificacion(String nitSinDv) {
        if (nitSinDv == null || !nitSinDv.matches("\\d{1,15}")) {
            throw new IllegalArgumentException("El NIT debe tener entre 1 y 15 dígitos");
        }
        int suma = 0;
        int largo = nitSinDv.length();
        for (int i = 0; i < largo; i++) {
            int digito = nitSinDv.charAt(largo - 1 - i) - '0';
            suma += digito * PESOS_NIT[i];
        }
        int residuo = suma % 11;
        return residuo > 1 ? 11 - residuo : residuo;
    }

    /** Acepta "900123456-8", "900.123.456-8" o solo "900123456" (en ese caso devuelve el DV calculado). */
    public ResultadoValidacion validarNit(String entrada) {
        if (entrada == null || entrada.isBlank()) {
            return ResultadoValidacion.error("nit", entrada, "El NIT es obligatorio");
        }
        String limpio = entrada.replace(".", "").replace(" ", "");
        String[] partes = limpio.split("-");
        if (partes.length > 2 || !partes[0].matches("\\d{6,15}")) {
            return ResultadoValidacion.error("nit", entrada, "Formato inválido. Use 900123456-8 o 900123456");
        }
        int dvCalculado = calcularDigitoVerificacion(partes[0]);
        Map<String, Object> detalles = new LinkedHashMap<>();
        detalles.put("numero", partes[0]);
        detalles.put("digitoVerificacion", dvCalculado);
        detalles.put("formateado", formatearMiles(partes[0]) + "-" + dvCalculado);

        if (partes.length == 1) {
            return ResultadoValidacion.ok("nit", entrada, "DV calculado: " + dvCalculado, detalles);
        }
        if (!partes[1].matches("\\d")) {
            return ResultadoValidacion.error("nit", entrada, "El dígito de verificación debe ser un solo número");
        }
        int dvRecibido = partes[1].charAt(0) - '0';
        if (dvRecibido != dvCalculado) {
            return new ResultadoValidacion("nit", entrada, false,
                    "El DV no coincide: se esperaba " + dvCalculado, detalles);
        }
        return ResultadoValidacion.ok("nit", entrada, "NIT válido", detalles);
    }

    /** Cédula de ciudadanía: solo dígitos, entre 6 y 10, sin ceros a la izquierda. */
    public ResultadoValidacion validarCedula(String entrada) {
        if (entrada == null || entrada.isBlank()) {
            return ResultadoValidacion.error("cedula", entrada, "La cédula es obligatoria");
        }
        String limpio = entrada.replace(".", "").replace(" ", "");
        if (!limpio.matches("\\d+")) {
            return ResultadoValidacion.error("cedula", entrada, "La cédula solo puede tener números");
        }
        if (limpio.startsWith("0")) {
            return ResultadoValidacion.error("cedula", entrada, "La cédula no puede empezar por 0");
        }
        if (limpio.length() < 6 || limpio.length() > 10) {
            return ResultadoValidacion.error("cedula", entrada, "La cédula debe tener entre 6 y 10 dígitos");
        }
        return ResultadoValidacion.ok("cedula", entrada, "Formato de cédula válido",
                Map.of("numero", limpio, "formateado", formatearMiles(limpio)));
    }

    /** Placas: carro (ABC123), moto (ABC12D) y remolque (R12345). */
    public ResultadoValidacion validarPlaca(String entrada) {
        if (entrada == null || entrada.isBlank()) {
            return ResultadoValidacion.error("placa", entrada, "La placa es obligatoria");
        }
        String limpio = entrada.toUpperCase().replace("-", "").replace(" ", "");
        String tipo;
        if (PLACA_CARRO.matcher(limpio).matches()) {
            tipo = "carro";
        } else if (PLACA_MOTO.matcher(limpio).matches()) {
            tipo = "moto";
        } else if (PLACA_REMOLQUE.matcher(limpio).matches()) {
            tipo = "remolque";
        } else {
            return ResultadoValidacion.error("placa", entrada,
                    "Formato no reconocido. Ejemplos: ABC123 (carro), ABC12D (moto), R12345 (remolque)");
        }
        int ultimoDigito = lastDigit(limpio);
        return ResultadoValidacion.ok("placa", entrada, "Placa de " + tipo + " válida",
                Map.of("placa", limpio, "tipoVehiculo", tipo, "ultimoDigito", ultimoDigito));
    }

    /** Celular colombiano: 10 dígitos que empiezan por 3, con o sin indicativo +57. */
    public ResultadoValidacion validarCelular(String entrada) {
        if (entrada == null || entrada.isBlank()) {
            return ResultadoValidacion.error("celular", entrada, "El celular es obligatorio");
        }
        String limpio = entrada.replaceAll("[\\s()-]", "");
        if (limpio.startsWith("+57")) {
            limpio = limpio.substring(3);
        } else if (limpio.startsWith("57") && limpio.length() == 12) {
            limpio = limpio.substring(2);
        }
        if (!limpio.matches("3\\d{9}")) {
            return ResultadoValidacion.error("celular", entrada,
                    "Debe tener 10 dígitos y empezar por 3, por ejemplo 3001234567");
        }
        String formateado = "+57 " + limpio.substring(0, 3) + " " + limpio.substring(3, 6) + " " + limpio.substring(6);
        return ResultadoValidacion.ok("celular", entrada, "Celular válido",
                Map.of("numero", limpio, "formateado", formateado, "whatsapp", "https://wa.me/57" + limpio));
    }

    private static int lastDigit(String valor) {
        for (int i = valor.length() - 1; i >= 0; i--) {
            if (Character.isDigit(valor.charAt(i))) {
                return valor.charAt(i) - '0';
            }
        }
        return -1;
    }

    private static String formatearMiles(String digitos) {
        StringBuilder sb = new StringBuilder(digitos);
        for (int i = sb.length() - 3; i > 0; i -= 3) {
            sb.insert(i, '.');
        }
        return sb.toString();
    }
}
