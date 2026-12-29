package co.danielpena.picoplaca.web;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.HttpMediaTypeNotAcceptableException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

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

    @ExceptionHandler(NoResourceFoundException.class)
    public ProblemDetail rutaNoEncontrada(NoResourceFoundException ex) {
        return problema(HttpStatus.NOT_FOUND, "Ruta no encontrada", "No existe la ruta '/" + ex.getResourcePath() + "'");
    }

    /** Conserva la cabecera Allow, que le dice al cliente qué métodos sí puede usar. */
    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ProblemDetail> metodoNoPermitido(HttpRequestMethodNotSupportedException ex) {
        return ResponseEntity.status(HttpStatus.METHOD_NOT_ALLOWED)
                .headers(ex.getHeaders())
                .body(problema(HttpStatus.METHOD_NOT_ALLOWED, "Método no permitido",
                        "El método " + ex.getMethod() + " no está permitido en esta ruta"));
    }

    @ExceptionHandler(HttpMediaTypeNotAcceptableException.class)
    public ProblemDetail formatoNoDisponible(HttpMediaTypeNotAcceptableException ex) {
        return problema(HttpStatus.NOT_ACCEPTABLE, "Formato no disponible", "La API solo responde en JSON");
    }

    private static ProblemDetail problema(HttpStatus estado, String titulo, String detalle) {
        ProblemDetail problema = ProblemDetail.forStatusAndDetail(estado, detalle);
        problema.setTitle(titulo);
        return problema;
    }
}
