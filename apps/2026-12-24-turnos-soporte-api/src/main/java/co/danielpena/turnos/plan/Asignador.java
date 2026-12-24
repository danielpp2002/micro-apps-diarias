package co.danielpena.turnos.plan;

import java.util.Arrays;
import java.util.Random;

/**
 * Núcleo del reparto, sin fechas ni Spring: días y personas son índices.
 *
 * <ol>
 *   <li><b>Cobertura (exacta).</b> Programación dinámica de atrás hacia adelante: para cada día y cada
 *       combinación de las últimas {@code descanso} guardias calcula el mínimo de días que quedarán sin cubrir.</li>
 *   <li><b>Reparto inicial.</b> Se recorre el calendario eligiendo, entre las opciones que conservan ese mínimo,
 *       a la persona con menor saldo.</li>
 *   <li><b>Mejora local.</b> Reasigna o intercambia guardias mientras baje la suma de saldos al cuadrado.</li>
 * </ol>
 *
 * Los pasos 2 y 3 se repiten desde varios repartos iniciales con algo de azar, porque la mejora local puede
 * quedarse en un resultado bueno pero no el mejor. La semilla es fija: la misma entrada da siempre el mismo plan.
 */
final class Asignador {

    static final int NADIE = -1;
    private static final double MEJORA_MINIMA = 1e-9;
    private static final int INTENTOS = 200;
    private static final long SEMILLA = 20261224L;

    private final boolean[][] disponible;
    private final int[] puntos;
    private final double[] pesoCuota;
    private final double[] saldoPrevio;
    private final int descanso;
    private final int dias;
    private final int personas;

    /**
     * @param disponible  [persona][día]
     * @param puntos      puntos de cada día
     * @param pesoCuota   parte del total que le corresponde a cada persona (se normaliza)
     * @param saldoPrevio saldo con el que llega cada persona
     * @param descanso    días libres obligatorios después de una guardia
     */
    Asignador(boolean[][] disponible, int[] puntos, double[] pesoCuota, double[] saldoPrevio, int descanso) {
        this.disponible = disponible;
        this.puntos = puntos;
        this.pesoCuota = pesoCuota;
        this.saldoPrevio = saldoPrevio;
        this.descanso = descanso;
        this.dias = puntos.length;
        this.personas = disponible.length;
    }

    /** Devuelve el índice de la persona de cada día, o {@link #NADIE}. */
    int[] asignar() {
        int[][] minimo = minimoSinCubrir();
        Random azar = new Random(SEMILLA);
        double ruidoMaximo = Arrays.stream(puntos).max().orElse(0);
        int[] mejor = null;
        double menorDesequilibrio = Double.POSITIVE_INFINITY;
        for (int intento = 0; intento < INTENTOS; intento++) {
            int[] asignacion = repartoInicial(minimo, azar, intento == 0 ? 0 : ruidoMaximo);
            mejorar(asignacion);
            double desequilibrio = desequilibrio(asignacion);
            if (desequilibrio < menorDesequilibrio - MEJORA_MINIMA) {
                mejor = asignacion;
                menorDesequilibrio = desequilibrio;
            }
        }
        return mejor;
    }

    /** Suma de los saldos finales al cuadrado: 0 es un reparto perfecto. */
    double desequilibrio(int[] asignacion) {
        return Arrays.stream(saldos(asignacion)).map(s -> s * s).sum();
    }

    /** Puntos que le corresponden a cada persona según los días que sí quedaron cubiertos. */
    double[] cuotas(int[] asignacion) {
        int total = 0;
        for (int d = 0; d < dias; d++) {
            if (asignacion[d] != NADIE) {
                total += puntos[d];
            }
        }
        double suma = Arrays.stream(pesoCuota).sum();
        double[] cuotas = new double[personas];
        for (int p = 0; p < personas; p++) {
            cuotas[p] = suma == 0 ? 0 : total * pesoCuota[p] / suma;
        }
        return cuotas;
    }

    private double[] saldos(int[] asignacion) {
        double[] cuotas = cuotas(asignacion);
        double[] saldo = new double[personas];
        for (int p = 0; p < personas; p++) {
            saldo[p] = saldoPrevio[p] - cuotas[p];
        }
        for (int d = 0; d < dias; d++) {
            if (asignacion[d] != NADIE) {
                saldo[asignacion[d]] += puntos[d];
            }
        }
        return saldo;
    }

    // --- 1. Cobertura ---------------------------------------------------------------------------------------

    /*
     * Un estado son las últimas `descanso` guardias escritas como número en base personas + 1
     * (0 = nadie, p + 1 = persona p). La guardia más reciente es el dígito menos significativo.
     */
    private int[][] minimoSinCubrir() {
        int estados = estados();
        int[][] minimo = new int[dias + 1][estados];
        for (int d = dias - 1; d >= 0; d--) {
            for (int estado = 0; estado < estados; estado++) {
                int mejor = 1 + minimo[d + 1][siguiente(estado, NADIE)];
                for (int p = 0; p < personas; p++) {
                    if (disponible[p][d] && !enDescanso(estado, p)) {
                        mejor = Math.min(mejor, minimo[d + 1][siguiente(estado, p)]);
                    }
                }
                minimo[d][estado] = mejor;
            }
        }
        return minimo;
    }

    private int estados() {
        int estados = 1;
        for (int i = 0; i < descanso; i++) {
            estados *= personas + 1;
        }
        return estados;
    }

    private int siguiente(int estado, int persona) {
        return (estado * (personas + 1) + persona + 1) % estados();
    }

    private boolean enDescanso(int estado, int persona) {
        for (int resto = estado; resto > 0; resto /= personas + 1) {
            if (resto % (personas + 1) == persona + 1) {
                return true;
            }
        }
        return false;
    }

    // --- 2. Reparto inicial ---------------------------------------------------------------------------------

    private int[] repartoInicial(int[][] minimo, Random azar, double ruidoMaximo) {
        double[] carga = saldoPrevio.clone();
        int[] asignacion = new int[dias];
        int estado = 0;
        for (int d = 0; d < dias; d++) {
            int elegida = NADIE;
            double menorCarga = Double.POSITIVE_INFINITY;
            for (int p = 0; p < personas; p++) {
                boolean conservaElMinimo = disponible[p][d] && !enDescanso(estado, p)
                        && minimo[d + 1][siguiente(estado, p)] == minimo[d][estado];
                if (!conservaElMinimo) {
                    continue;
                }
                double cargaConRuido = carga[p] + azar.nextDouble() * ruidoMaximo;
                if (cargaConRuido < menorCarga) {
                    elegida = p;
                    menorCarga = cargaConRuido;
                }
            }
            // Si dejar vacío hoy o más adelante cuesta lo mismo, algunos intentos prueban a dejarlo hoy.
            boolean vacioConservaElMinimo = 1 + minimo[d + 1][siguiente(estado, NADIE)] == minimo[d][estado];
            if (ruidoMaximo > 0 && vacioConservaElMinimo && azar.nextBoolean()) {
                elegida = NADIE;
            }
            asignacion[d] = elegida;
            if (elegida != NADIE) {
                carga[elegida] += puntos[d];
            }
            estado = siguiente(estado, elegida);
        }
        return asignacion;
    }

    // --- 3. Mejora local ------------------------------------------------------------------------------------

    private void mejorar(int[] asignacion) {
        double[] saldo = saldos(asignacion);
        boolean huboMejora = true;
        while (huboMejora) {
            huboMejora = false;
            for (int d = 0; d < dias; d++) {
                if (asignacion[d] != NADIE) {
                    huboMejora |= reasignar(asignacion, saldo, d);
                    huboMejora |= intercambiar(asignacion, saldo, d);
                }
            }
        }
    }

    private boolean reasignar(int[] asignacion, double[] saldo, int dia) {
        for (int nueva = 0; nueva < personas; nueva++) {
            int actual = asignacion[dia];
            if (nueva == actual || !mejora(saldo, actual, nueva, puntos[dia])) {
                continue;
            }
            asignacion[dia] = nueva;
            if (esValida(asignacion, dia)) {
                mover(saldo, actual, nueva, puntos[dia]);
                return true;
            }
            asignacion[dia] = actual;
        }
        return false;
    }

    private boolean intercambiar(int[] asignacion, double[] saldo, int dia) {
        for (int otro = dia + 1; otro < dias; otro++) {
            int a = asignacion[dia];
            int b = asignacion[otro];
            int diferencia = puntos[dia] - puntos[otro];
            if (b == NADIE || a == b || !mejora(saldo, a, b, diferencia)) {
                continue;
            }
            asignacion[dia] = b;
            asignacion[otro] = a;
            if (esValida(asignacion, dia) && esValida(asignacion, otro)) {
                mover(saldo, a, b, diferencia);
                return true;
            }
            asignacion[dia] = a;
            asignacion[otro] = b;
        }
        return false;
    }

    /** ¿Baja la suma de cuadrados si {@code cantidad} puntos pasan de una persona a otra? */
    private static boolean mejora(double[] saldo, int de, int a, int cantidad) {
        double antes = saldo[de] * saldo[de] + saldo[a] * saldo[a];
        double despues = Math.pow(saldo[de] - cantidad, 2) + Math.pow(saldo[a] + cantidad, 2);
        return despues < antes - MEJORA_MINIMA;
    }

    private static void mover(double[] saldo, int de, int a, int cantidad) {
        saldo[de] -= cantidad;
        saldo[a] += cantidad;
    }

    private boolean esValida(int[] asignacion, int dia) {
        int persona = asignacion[dia];
        if (!disponible[persona][dia]) {
            return false;
        }
        for (int d = Math.max(0, dia - descanso); d <= Math.min(dias - 1, dia + descanso); d++) {
            if (d != dia && asignacion[d] == persona) {
                return false;
            }
        }
        return true;
    }
}
