package co.danielpena.validador.service;

import java.util.Map;

/**
 * Respuesta uniforme de todas las validaciones.
 *
 * @param tipo     qué se validó (nit, cedula, placa, celular)
 * @param entrada  el valor recibido, tal cual
 * @param valido   true si el valor cumple las reglas
 * @param mensaje  explicación legible para el usuario
 * @param detalles datos extra (dígito de verificación, tipo de placa, operador...)
 */
public record ResultadoValidacion(String tipo, String entrada, boolean valido, String mensaje,
                                  Map<String, Object> detalles) {

    public static ResultadoValidacion ok(String tipo, String entrada, String mensaje, Map<String, Object> detalles) {
        return new ResultadoValidacion(tipo, entrada, true, mensaje, detalles);
    }

    public static ResultadoValidacion error(String tipo, String entrada, String mensaje) {
        return new ResultadoValidacion(tipo, entrada, false, mensaje, Map.of());
    }
}
