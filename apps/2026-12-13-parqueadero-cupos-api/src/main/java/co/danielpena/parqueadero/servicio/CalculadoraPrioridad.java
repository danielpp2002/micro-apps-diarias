package co.danielpena.parqueadero.servicio;

import co.danielpena.parqueadero.dominio.Solicitud;

import java.util.ArrayList;
import java.util.List;

/** Convierte los beneficios de una solicitud en puntos. Sin Spring: se prueba con tests unitarios. */
public class CalculadoraPrioridad {

    private final ReglasPrioridad reglas;

    public CalculadoraPrioridad(ReglasPrioridad reglas) {
        this.reglas = reglas;
    }

    public Puntaje calcular(Solicitud s) {
        int total = 0;
        List<String> motivos = new ArrayList<>();
        if (s.isDiscapacidad()) {
            total += reglas.discapacidad();
            motivos.add("Discapacidad +" + reglas.discapacidad());
        }
        if (s.isMovilidadReducida()) {
            total += reglas.movilidadReducida();
            motivos.add("Embarazo o movilidad reducida +" + reglas.movilidadReducida());
        }
        if (s.isJornadaCompleta()) {
            total += reglas.jornadaCompleta();
            motivos.add("Jornada completa +" + reglas.jornadaCompleta());
        }
        int adicionales = Math.min(Math.max(s.getOcupantes() - 1, 0), reglas.maxOcupantesAdicionales());
        if (adicionales > 0) {
            int puntos = adicionales * reglas.porOcupanteAdicional();
            total += puntos;
            motivos.add("Carro compartido (" + adicionales + " acompañante" + (adicionales > 1 ? "s" : "") + ") +" + puntos);
        }
        int anios = Math.min(Math.max(s.getAntiguedadAnios(), 0), reglas.maxAniosAntiguedad());
        if (anios > 0) {
            int puntos = anios * reglas.porAnioAntiguedad();
            total += puntos;
            motivos.add("Antigüedad (" + anios + " año" + (anios > 1 ? "s" : "") + ") +" + puntos);
        }
        return new Puntaje(total, List.copyOf(motivos));
    }
}
