package co.danielpena.parqueadero.servicio;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** Puntos que suma cada beneficio. Se configuran en application.properties con el prefijo "prioridad". */
@ConfigurationProperties(prefix = "prioridad")
public record ReglasPrioridad(
        int discapacidad,
        int movilidadReducida,
        int jornadaCompleta,
        int porOcupanteAdicional,
        int maxOcupantesAdicionales,
        int porAnioAntiguedad,
        int maxAniosAntiguedad) {

    public static ReglasPrioridad porDefecto() {
        return new ReglasPrioridad(100, 60, 40, 10, 3, 2, 5);
    }
}
