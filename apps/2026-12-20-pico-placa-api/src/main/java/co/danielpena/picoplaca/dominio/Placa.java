package co.danielpena.picoplaca.dominio;

import java.util.regex.Pattern;

/**
 * Placa colombiana normalizada. Se aceptan espacios, guiones y minúsculas: " abc-123 " se lee como ABC123.
 * Carro particular: tres letras y tres números. Moto: tres letras, dos números y una letra.
 */
public record Placa(String valor, TipoVehiculo tipo) {

    private static final Pattern CARRO = Pattern.compile("^[A-Z]{3}\\d{3}$");
    private static final Pattern MOTO = Pattern.compile("^[A-Z]{3}\\d{2}[A-Z]$");

    public static Placa de(String texto) {
        if (texto == null) {
            throw new PlacaInvalidaException("");
        }
        String limpia = texto.replaceAll("[\\s-]", "").toUpperCase();
        if (CARRO.matcher(limpia).matches()) {
            return new Placa(limpia, TipoVehiculo.CARRO);
        }
        if (MOTO.matcher(limpia).matches()) {
            return new Placa(limpia, TipoVehiculo.MOTO);
        }
        throw new PlacaInvalidaException(texto);
    }

    public int primerDigito() {
        return Character.getNumericValue(valor.charAt(3));
    }

    public int ultimoDigito() {
        return Character.getNumericValue(valor.charAt(5 - (tipo == TipoVehiculo.MOTO ? 1 : 0)));
    }
}
