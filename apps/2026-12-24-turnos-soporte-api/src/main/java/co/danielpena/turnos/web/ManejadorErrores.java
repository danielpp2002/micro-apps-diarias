package co.danielpena.turnos.web;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Respuestas de error en formato RFC 9457 (application/problem+json) con mensajes en español. */
@RestControllerAdvice
public class ManejadorErrores {

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ProblemDetail camposInvalidos(MethodArgumentNotValidException ex) {
        List<String> errores = ex.getBindingResult().getFieldErrors().stream()
                .map(e -> e.getField() + ": " + e.getDefaultMessage()).sorted().toList();
        ProblemDetail problema = problema("Datos inválidos", "Revisa los campos indicados en 'errores'");
        problema.setProperty("errores", errores);
        return problema;
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ProblemDetail datoInvalido(IllegalArgumentException ex) {
        return problema("Dato inválido", ex.getMessage());
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ProblemDetail cuerpoIlegible() {
        return problema("Cuerpo ilegible",
                "El cuerpo debe ser JSON válido, con fechas AAAA-MM-DD y horas HH:MM");
    }

    private static ProblemDetail problema(String titulo, String detalle) {
        ProblemDetail problema = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, detalle);
        problema.setTitle(titulo);
        return problema;
    }
}
