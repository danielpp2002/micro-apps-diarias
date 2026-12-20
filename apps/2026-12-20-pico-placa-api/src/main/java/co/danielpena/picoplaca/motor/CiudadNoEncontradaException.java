package co.danielpena.picoplaca.motor;

public class CiudadNoEncontradaException extends RuntimeException {

    public CiudadNoEncontradaException(String ciudad) {
        super("No hay reglas configuradas para la ciudad '" + ciudad + "'");
    }
}
