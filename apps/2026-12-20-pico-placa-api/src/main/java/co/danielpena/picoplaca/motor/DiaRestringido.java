package co.danielpena.picoplaca.motor;

import java.time.LocalDate;
import java.util.List;

public record DiaRestringido(LocalDate fecha, String diaSemana, List<String> franjas) {
}
