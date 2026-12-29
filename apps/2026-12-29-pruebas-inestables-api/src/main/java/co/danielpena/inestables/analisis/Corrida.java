package co.danielpena.inestables.analisis;

import java.time.Instant;
import java.util.List;

import co.danielpena.inestables.reporte.CasoPrueba;

/** Una ejecución completa de la suite, tal como la necesita el análisis. */
public record Corrida(long id, String commit, Instant fecha, List<CasoPrueba> casos) {
}
