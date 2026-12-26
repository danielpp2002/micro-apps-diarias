package co.danielpena.parqueadero.runt;

/** Error de la consulta automática con un mensaje que se le puede mostrar a la persona. */
public class ConsultaRuntException extends RuntimeException {

    private final boolean culpaDelUsuario;

    public ConsultaRuntException(String mensaje, boolean culpaDelUsuario) {
        super(mensaje);
        this.culpaDelUsuario = culpaDelUsuario;
    }

    /** true si la persona puede corregirlo (cédula o placa); false si es un problema del servicio. */
    public boolean isCulpaDelUsuario() {
        return culpaDelUsuario;
    }
}
