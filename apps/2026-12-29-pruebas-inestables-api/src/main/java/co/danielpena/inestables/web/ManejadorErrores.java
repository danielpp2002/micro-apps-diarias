package co.danielpena.inestables.web;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;

import co.danielpena.inestables.registro.HistorialService.EjecucionRepetidaException;
import co.danielpena.inestables.registro.HistorialService.SinHistorialException;
import co.danielpena.inestables.reporte.ReporteInvalidoException;

/** Respuestas de error en formato RFC 9457 (application/problem+json) con mensajes en español. */
@RestControllerAdvice
public class ManejadorErrores {

    @ExceptionHandler(ReporteInvalidoException.class)
    public ProblemDetail reporteInvalido(ReporteInvalidoException ex) {
        return problema(HttpStatus.BAD_REQUEST, "Reporte inválido", ex.getMessage());
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ProblemDetail datoInvalido(IllegalArgumentException ex) {
        return problema(HttpStatus.BAD_REQUEST, "Dato inválido", ex.getMessage());
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ProblemDetail faltaParametro(MissingServletRequestParameterException ex) {
        return problema(HttpStatus.BAD_REQUEST, "Dato inválido", ex.getParameterName() + ": es obligatorio");
    }

    @ExceptionHandler(MissingServletRequestPartException.class)
    public ProblemDetail faltaArchivo(MissingServletRequestPartException ex) {
        return problema(HttpStatus.BAD_REQUEST, "Dato inválido", ex.getRequestPartName() + ": es obligatorio");
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ProblemDetail tipoInvalido(MethodArgumentTypeMismatchException ex) {
        return problema(HttpStatus.BAD_REQUEST, "Dato inválido", ex.getName() + ": el valor no es válido");
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ProblemDetail archivoGrande() {
        return problema(HttpStatus.CONTENT_TOO_LARGE, "Archivo demasiado grande",
                "Máximo 10 MB por archivo y 20 MB por envío. Comprime los reportes en un .zip");
    }

    @ExceptionHandler(MultipartException.class)
    public ProblemDetail envioInvalido() {
        return problema(HttpStatus.BAD_REQUEST, "Dato inválido",
                "Envía los reportes como multipart/form-data en el campo 'archivos'");
    }

    @ExceptionHandler(SinHistorialException.class)
    public ProblemDetail sinHistorial(SinHistorialException ex) {
        return problema(HttpStatus.NOT_FOUND, "Sin historial", ex.getMessage());
    }

    @ExceptionHandler(EjecucionRepetidaException.class)
    public ProblemDetail repetida(EjecucionRepetidaException ex) {
        return problema(HttpStatus.CONFLICT, "Ejecución repetida", ex.getMessage());
    }

    /** Dos envíos simultáneos con el mismo identificador: la restricción única de la base decide. */
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ProblemDetail repetidaSimultanea() {
        return problema(HttpStatus.CONFLICT, "Ejecución repetida",
                "La ejecución ya está registrada en este proyecto");
    }

    private static ProblemDetail problema(HttpStatus estado, String titulo, String detalle) {
        ProblemDetail problema = ProblemDetail.forStatusAndDetail(estado, detalle);
        problema.setTitle(titulo);
        return problema;
    }
}
