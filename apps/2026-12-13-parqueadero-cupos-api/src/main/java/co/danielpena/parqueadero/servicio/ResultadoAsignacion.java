package co.danielpena.parqueadero.servicio;

import co.danielpena.parqueadero.dominio.TipoVehiculo;

import java.time.LocalDateTime;
import java.util.List;

public record ResultadoAsignacion(
        LocalDateTime ejecutadaEn,
        List<Asignado> asignados,
        List<EnEspera> listaEspera,
        List<NoElegible> noElegibles,
        List<String> cuposLibres) {

    public record Asignado(String cupo, boolean preferencial, String placa, TipoVehiculo tipo,
                           String solicitante, int puntaje, List<String> motivos) {
    }

    public record EnEspera(int posicion, String placa, TipoVehiculo tipo, String solicitante,
                           int puntaje, List<String> motivos) {
    }

    public record NoElegible(String placa, String solicitante, String razon) {
    }
}
