package co.danielpena.picoplaca.web;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import co.danielpena.picoplaca.motor.CiudadNoEncontradaException;

/** Respuestas de error en formato RFC 7807 (application/problem+json) con mensajes en español. */
@RestControllerAdvice
public class ManejadorErrores {

    @ExceptionHandler(CiudadNoEncontradaException.class)
    public ProblemDetail ciudadNoEncontrada(CiudadNoEncontradaException ex) {
        return problema(HttpStatus.NOT_FOUND, "Ciudad no encontrada", ex.getMessage());
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ProblemDetail datoInvalido(IllegalArgumentException ex) {
        return problema(HttpStatus.BAD_REQUEST, "Dato inválido", ex.getMessage());
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ProblemDetail faltaParametro(MissingServletRequestParameterException ex) {
        return problema(HttpStatus.BAD_REQUEST, "Falta un parámetro",
                "El parámetro '" + ex.getParameterName() + "' es obligatorio");
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ProblemDetail formatoInvalido(MethodArgumentTypeMismatchException ex) {
        return problema(HttpStatus.BAD_REQUEST, "Formato inválido",
                "El valor '" + ex.getValue() + "' no es válido para '" + ex.getName() + "'");
    }

    private static ProblemDetail problema(HttpStatus estado, String titulo, String detalle) {
        ProblemDetail problema = ProblemDetail.forStatusAndDetail(estado, detalle);
        problema.setTitle(titulo);
        return problema;
    }
}
