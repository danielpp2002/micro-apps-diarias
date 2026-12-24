package co.danielpena.turnos.plan;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Datos para planificar las guardias de un equipo. Cada guardia dura 24 horas y empieza a {@code horaCambio}.
 * Los campos opcionales que llegan vacíos toman su valor por defecto en los constructores.
 */
public record SolicitudPlan(
        @NotBlank(message = "es obligatorio") @Size(max = 60, message = "admite máximo 60 caracteres") String equipo,
        @NotNull(message = "es obligatorio") LocalDate inicio,
        @NotNull(message = "es obligatorio") LocalDate fin,
        LocalTime horaCambio,
        @Min(value = 0, message = "debe estar entre 0 y 3")
        @Max(value = 3, message = "debe estar entre 0 y 3") Integer descansoDias,
        @Valid Puntos puntos,
        @NotEmpty(message = "debe tener al menos una persona")
        @Size(max = 15, message = "admite máximo 15 personas")
        List<@NotNull(message = "no puede ser nula") @Valid Persona> personas) {

    public SolicitudPlan {
        horaCambio = horaCambio == null ? LocalTime.of(8, 0) : horaCambio;
        descansoDias = descansoDias == null ? 1 : descansoDias;
        puntos = puntos == null ? new Puntos(null, null, null) : puntos;
    }

    /** Cuánto "pesa" cada tipo de día en el reparto. */
    public record Puntos(
            @Min(value = 1, message = "debe estar entre 1 y 10")
            @Max(value = 10, message = "debe estar entre 1 y 10") Integer habil,
            @Min(value = 1, message = "debe estar entre 1 y 10")
            @Max(value = 10, message = "debe estar entre 1 y 10") Integer sabado,
            @Min(value = 1, message = "debe estar entre 1 y 10")
            @Max(value = 10, message = "debe estar entre 1 y 10") Integer domingoFestivo) {

        public Puntos {
            habil = habil == null ? 1 : habil;
            sabado = sabado == null ? 2 : sabado;
            domingoFestivo = domingoFestivo == null ? 3 : domingoFestivo;
        }

        int de(TipoDia tipo) {
            return switch (tipo) {
                case HABIL -> habil;
                case SABADO -> sabado;
                case DOMINGO_FESTIVO -> domingoFestivo;
            };
        }
    }

    /**
     * @param saldoPrevio   {@code saldoFinal} del plan anterior: positivo si la persona hizo de más
     * @param ultimaGuardia última guardia del plan anterior, para respetar el descanso entre planes
     */
    public record Persona(
            @NotBlank(message = "es obligatorio") @Size(max = 60, message = "admite máximo 60 caracteres") String nombre,
            List<@NotNull(message = "no puede ser nula") @Valid Ausencia> ausencias,
            @DecimalMin(value = "-1000", message = "debe estar entre -1000 y 1000")
            @DecimalMax(value = "1000", message = "debe estar entre -1000 y 1000") Double saldoPrevio,
            LocalDate ultimaGuardia) {

        public Persona {
            nombre = nombre == null ? null : nombre.strip();
            ausencias = ausencias == null ? List.of() : ausencias;
            saldoPrevio = saldoPrevio == null ? 0.0 : saldoPrevio;
        }
    }

    /** Rango de fechas, ambas incluidas, en las que la persona no puede hacer guardia. */
    public record Ausencia(
            @NotNull(message = "es obligatorio") LocalDate desde,
            @NotNull(message = "es obligatorio") LocalDate hasta,
            @Size(max = 80, message = "admite máximo 80 caracteres") String motivo) {

        public Ausencia {
            motivo = motivo == null || motivo.isBlank() ? "ausencia" : motivo.strip();
        }

        boolean incluye(LocalDate fecha) {
            return !fecha.isBefore(desde) && !fecha.isAfter(hasta);
        }
    }
}
