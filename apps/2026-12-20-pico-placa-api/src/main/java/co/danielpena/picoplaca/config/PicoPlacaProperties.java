package co.danielpena.picoplaca.config;

import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.boot.context.properties.ConfigurationProperties;

import co.danielpena.picoplaca.dominio.TipoVehiculo;

/**
 * Reglas de pico y placa por ciudad, leídas de application.yml. Cambiar una norma no requiere tocar código.
 */
@ConfigurationProperties(prefix = "pico-placa")
public record PicoPlacaProperties(Map<String, Ciudad> ciudades) {

    public PicoPlacaProperties {
        ciudades = ciudades == null ? Map.of() : Map.copyOf(ciudades);
    }

    public record Ciudad(String nombre, String fuente, List<Regla> reglas) {
        public Ciudad {
            reglas = reglas == null ? List.of() : List.copyOf(reglas);
        }
    }

    /** Cómo se decide qué dígitos tienen restricción en una fecha. */
    public enum Esquema {
        /** Cada día de la semana restringe unos dígitos fijos. */
        DIA_SEMANA,
        /** Los días pares del mes restringen unos dígitos y los impares otros. */
        PARIDAD_DIA
    }

    /** Qué dígito de la placa cuenta. */
    public enum Digito {
        ULTIMO,
        PRIMERO
    }

    public record Franja(LocalTime inicio, LocalTime fin) {
        public boolean contiene(LocalTime hora) {
            return !hora.isBefore(inicio) && hora.isBefore(fin);
        }

        @Override
        public String toString() {
            return inicio + "-" + fin;
        }
    }

    public record Regla(
            TipoVehiculo tipoVehiculo,
            Esquema esquema,
            Digito digito,
            Map<DayOfWeek, List<Integer>> porDiaSemana,
            List<Integer> diasPares,
            List<Integer> diasImpares,
            List<Franja> franjas,
            Set<DayOfWeek> diasQueAplica,
            boolean aplicaEnFestivos) {

        public Regla {
            digito = digito == null ? Digito.ULTIMO : digito;
            porDiaSemana = porDiaSemana == null ? Map.of() : Map.copyOf(porDiaSemana);
            diasPares = diasPares == null ? List.of() : List.copyOf(diasPares);
            diasImpares = diasImpares == null ? List.of() : List.copyOf(diasImpares);
            franjas = franjas == null ? List.of() : List.copyOf(franjas);
            diasQueAplica = diasQueAplica == null || diasQueAplica.isEmpty()
                    ? EnumSet.range(DayOfWeek.MONDAY, DayOfWeek.FRIDAY)
                    : EnumSet.copyOf(diasQueAplica);
        }
    }
}
