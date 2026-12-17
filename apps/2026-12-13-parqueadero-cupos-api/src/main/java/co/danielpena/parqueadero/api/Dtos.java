package co.danielpena.parqueadero.api;

import co.danielpena.parqueadero.dominio.TipoVehiculo;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

import java.time.LocalDate;
import java.util.List;

public final class Dtos {

    private Dtos() {
    }

    public record VehiculoRequest(
            @NotBlank String placa,
            String marca,
            String linea,
            Integer modelo,
            String color,
            String servicio,
            String propietarioNombre,
            String propietarioDocumento,
            LocalDate soatVence,
            LocalDate tecnomecanicaVence,
            boolean autorizaTratamientoDatos,
            LocalDate verificadoEnRunt) {
    }

    public record SolicitudRequest(
            @NotBlank String placa,
            @NotBlank String solicitanteNombre,
            @NotBlank String solicitanteDocumento,
            boolean discapacidad,
            boolean movilidadReducida,
            boolean jornadaCompleta,
            @Min(1) @Max(9) Integer ocupantes,
            @Min(0) @Max(60) Integer antiguedadAnios) {
    }

    /** Lo que llena la persona desde el celular después de consultar su vehículo en el RUNT. */
    public record AutoservicioRequest(
            @NotBlank String placa,
            @NotBlank @jakarta.validation.constraints.Pattern(regexp = "\\d{5,10}", message = "debe tener entre 5 y 10 dígitos") String cedula,
            @NotBlank String nombre,
            boolean autorizaTratamientoDatos,
            LocalDate soatVence,
            LocalDate tecnomecanicaVence,
            boolean discapacidad,
            boolean movilidadReducida,
            boolean jornadaCompleta,
            @Min(1) @Max(9) Integer ocupantes,
            @Min(0) @Max(60) Integer antiguedadAnios,
            String tipoDocumento,
            String textoRunt) {
    }

    public record LeerRuntRequest(@NotBlank String placa, String texto) {
    }

    public record ConsultaRuntRequest(@NotBlank String documento, String tipoDocumento, boolean autorizaTratamientoDatos) {
    }

    public record AutoservicioResponse(Long solicitudId, String placa, String estado, int puntaje,
                                       List<String> motivos, List<String> alertas) {
    }

    public record CupoRequest(@NotBlank String codigo, TipoVehiculo tipo, boolean preferencial) {
    }

    public record LoteCuposRequest(@Min(0) @Max(500) int carros, @Min(0) @Max(500) int motos,
                                   @Min(0) @Max(100) int preferencialesCarro) {
    }

    /** Respuesta de la consulta por placa: lo registrado, las alertas y los enlaces para verificar. */
    public record ConsultaPlacaResponse(
            String placa,
            TipoVehiculo tipo,
            boolean registrado,
            Object vehiculo,
            List<String> alertas,
            String consultaRunt,
            String consultaSimit) {
    }

    public record SolicitudResponse(Long id, String placa, String solicitanteNombre, boolean discapacidad,
                                    boolean movilidadReducida, boolean jornadaCompleta, int ocupantes,
                                    int antiguedadAnios, String fechaSolicitud, int puntaje, List<String> motivos,
                                    String solicitanteDocumento, boolean vehiculoVerificado) {
    }
}
