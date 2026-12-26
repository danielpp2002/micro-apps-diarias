package co.danielpena.parqueadero.servicio;

import java.util.List;

/** Puntaje total con el detalle de cada beneficio, para que la decisión sea explicable. */
public record Puntaje(int total, List<String> motivos) {
}
