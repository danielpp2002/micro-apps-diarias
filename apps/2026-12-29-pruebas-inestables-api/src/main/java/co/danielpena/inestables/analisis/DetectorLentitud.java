package co.danielpena.inestables.analisis;

import java.util.List;

import co.danielpena.inestables.analisis.Informe.Lentitud;

/**
 * Compara la mediana de las últimas duraciones con las anteriores. Usa medianas porque un solo
 * pico no debe marcar una prueba, y descuenta lo que se haya frenado la suite completa.
 */
final class DetectorLentitud {

    static final int RECIENTES = 5;
    static final int MINIMO_ANTERIORES = 5;
    static final double VECES = 1.5;
    static final long DIFERENCIA_MS = 100;
    static final int PRUEBAS_PARA_FACTOR = 10;
    /** Por debajo de esto, las proporciones son puro ruido del reloj. */
    static final long BASE_MINIMA_MS = 20;

    private DetectorLentitud() {
    }

    /** Medianas de una prueba; {@code techoAnterior} es el cuartil superior de lo que tardaba antes. */
    record Comparacion(double antes, double techoAnterior, double ahora) {
    }

    /** Devuelve null si todavía no hay suficientes duraciones. */
    static Comparacion comparar(List<Long> duraciones) {
        int corte = duraciones.size() - RECIENTES;
        if (corte < MINIMO_ANTERIORES) {
            return null;
        }
        double[] antes = duraciones.subList(0, corte).stream().mapToDouble(Long::doubleValue).sorted().toArray();
        double[] ahora = duraciones.subList(corte, duraciones.size()).stream()
                .mapToDouble(Long::doubleValue).sorted().toArray();
        return new Comparacion(cuantil(antes, 0.5), cuantil(antes, 0.75), cuantil(ahora, 0.5));
    }

    /** Cuánto más lenta va la suite en general. Con pocas pruebas no se puede separar, y vale 1. */
    static double factorEntorno(List<Comparacion> comparaciones) {
        double[] proporciones = comparaciones.stream()
                .filter(c -> c.antes() >= BASE_MINIMA_MS)
                .mapToDouble(c -> c.ahora() / c.antes()).sorted().toArray();
        return proporciones.length < PRUEBAS_PARA_FACTOR ? 1 : Math.max(1, cuantil(proporciones, 0.5));
    }

    static Lentitud evaluar(Comparacion c, double factor) {
        if (c == null) {
            return null;
        }
        double esperado = c.antes() * factor;
        boolean lenta = c.ahora() >= esperado * VECES
                && c.ahora() - esperado >= DIFERENCIA_MS
                && c.ahora() > c.techoAnterior() * factor;
        return lenta ? new Lentitud(Math.round(c.antes()), Math.round(c.ahora()),
                Math.round(c.ahora() / Math.max(1, esperado) * 10) / 10.0) : null;
    }

    /** Cuantil con interpolación lineal sobre valores ya ordenados. */
    static double cuantil(double[] ordenados, double q) {
        double posicion = q * (ordenados.length - 1);
        int abajo = (int) Math.floor(posicion);
        int arriba = (int) Math.ceil(posicion);
        return ordenados[abajo] + (posicion - abajo) * (ordenados[arriba] - ordenados[abajo]);
    }
}
