package co.danielpena.picoplaca.dominio;

public class PlacaInvalidaException extends IllegalArgumentException {

    public PlacaInvalidaException(String placa) {
        super("La placa '" + placa + "' no tiene un formato colombiano válido (carro ABC123, moto ABC12D)");
    }
}
