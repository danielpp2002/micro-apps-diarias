package co.danielpena.inestables.reporte;

/** El archivo recibido no se puede leer como reporte de pruebas. */
public class ReporteInvalidoException extends RuntimeException {

    public ReporteInvalidoException(String mensaje) {
        super(mensaje);
    }
}
