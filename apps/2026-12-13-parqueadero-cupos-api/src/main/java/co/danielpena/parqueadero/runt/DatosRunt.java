package co.danielpena.parqueadero.runt;

import java.time.LocalDate;

/** Lo que nos interesa de una consulta al RUNT. El RUNT no entrega el nombre del propietario. */
public record DatosRunt(
        String marca,
        String linea,
        Integer modelo,
        String color,
        String servicio,
        String clase,
        String estado,
        LocalDate soatVence,
        LocalDate tecnomecanicaVence) {
}
