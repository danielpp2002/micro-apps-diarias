package co.danielpena.picoplaca.motor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import co.danielpena.picoplaca.dominio.TipoVehiculo;

public record ResultadoConsulta(
        String ciudad,
        String placa,
        TipoVehiculo tipoVehiculo,
        int digitoEvaluado,
        LocalDateTime fechaHora,
        String diaSemana,
        String festivo,
        boolean restriccionHoy,
        List<String> franjas,
        boolean puedeCircular,
        String mensaje,
        LocalDate proximaRestriccion) {
}
