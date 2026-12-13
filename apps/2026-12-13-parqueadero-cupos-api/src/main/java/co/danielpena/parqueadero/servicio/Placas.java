package co.danielpena.parqueadero.servicio;

import co.danielpena.parqueadero.dominio.TipoVehiculo;

import java.util.Locale;
import java.util.regex.Pattern;

/** Normaliza y clasifica placas colombianas: carro ABC123, moto ABC12D. */
public final class Placas {

    private static final Pattern CARRO = Pattern.compile("^[A-Z]{3}\\d{3}$");
    private static final Pattern MOTO = Pattern.compile("^[A-Z]{3}\\d{2}[A-Z]$");

    private Placas() {
    }

    public static String normalizar(String placa) {
        if (placa == null) {
            throw new DatoInvalidoException("La placa es obligatoria");
        }
        String limpia = placa.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]", "");
        tipo(limpia);
        return limpia;
    }

    public static TipoVehiculo tipo(String placaNormalizada) {
        if (CARRO.matcher(placaNormalizada).matches()) {
            return TipoVehiculo.CARRO;
        }
        if (MOTO.matcher(placaNormalizada).matches()) {
            return TipoVehiculo.MOTO;
        }
        throw new DatoInvalidoException("Placa no válida: " + placaNormalizada + ". Usa ABC123 (carro) o ABC12D (moto)");
    }
}
