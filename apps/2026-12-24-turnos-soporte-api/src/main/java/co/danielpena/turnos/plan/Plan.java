package co.danielpena.turnos.plan;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public record Plan(
        String equipo,
        LocalDate inicio,
        LocalDate fin,
        LocalTime horaCambio,
        List<Guardia> guardias,
        List<Resumen> resumen,
        List<LocalDate> diasSinCubrir) {

    /**
     * @param festivo         nombre del festivo o {@code null}
     * @param persona         quien hace la guardia o {@code null} si el día quedó sin cubrir
     * @param motivoSinCubrir por qué no pudo cada persona, solo cuando el día quedó sin cubrir
     */
    public record Guardia(LocalDate fecha, String diaSemana, TipoDia tipo, String festivo, int puntos,
                          String persona, String motivoSinCubrir) {
    }

    /**
     * @param cuota      puntos que le tocaban según los días que estuvo disponible
     * @param saldoFinal {@code saldoPrevio + puntos - cuota}; se envía como saldoPrevio del siguiente plan
     */
    public record Resumen(String persona, int guardias, int habiles, int sabados, int domingosFestivos,
                          int puntos, double cuota, double saldoPrevio, double saldoFinal,
                          LocalDate ultimaGuardia) {
    }
}
