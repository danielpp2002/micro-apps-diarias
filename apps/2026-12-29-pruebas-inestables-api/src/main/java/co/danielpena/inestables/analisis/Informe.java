package co.danielpena.inestables.analisis;

import java.time.Instant;
import java.util.List;

/**
 * @param ejecuciones ejecuciones analizadas, de la más antigua a la más reciente
 * @param pruebas     solo las que necesitan atención: inestables, rotas, sospechosas o más lentas
 */
public record Informe(Resumen resumen, List<EjecucionResumida> ejecuciones, List<PruebaAnalizada> pruebas) {

    /**
     * @param rojasSoloPorInestables ejecuciones en rojo en las que todo lo que falló era inestable
     * @param retiradas              pruebas que ya no aparecen en las últimas ejecuciones
     * @param factorEntorno          cuánto más lenta va toda la suite; 1.0 si no hay cambio o faltan datos
     */
    public record Resumen(int ejecuciones, int pruebas, int inestables, int rotas, int sospechosas, int lentas,
                          int retiradas, int rojas, int rojasSoloPorInestables, double factorEntorno) {
    }

    /** @param caida fallaron tantas pruebas a la vez que apunta al entorno, no a cada prueba */
    public record EjecucionResumida(long id, String commit, Instant fecha, int ejecutadas, int fallidas,
                                    boolean caida) {
    }

    /**
     * @param historial    una letra por ejecución: P pasó, F falló, R pasó al reintentar, O omitida, - ausente
     * @param rachaFallos  fallos seguidos hasta el resultado más reciente
     * @param fallaDesde   commit con el que empezó esa racha, o null si la prueba no está fallando
     * @param ultimoError  mensaje del fallo más reciente
     * @param lentitud     null si no se volvió más lenta
     */
    public record PruebaAnalizada(String clase, String nombre, Diagnostico diagnostico, List<String> evidencias,
                                  String historial, int ejecutadas, int fallidas, int rachaFallos,
                                  String fallaDesde, String ultimoError, Lentitud lentitud) {
    }

    /** @param veces cuánto creció por encima del cambio general de la suite */
    public record Lentitud(long antesMs, long ahoraMs, double veces) {
    }
}
