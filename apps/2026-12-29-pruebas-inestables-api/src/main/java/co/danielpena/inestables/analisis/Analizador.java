package co.danielpena.inestables.analisis;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import co.danielpena.inestables.analisis.DetectorLentitud.Comparacion;
import co.danielpena.inestables.analisis.Informe.EjecucionResumida;
import co.danielpena.inestables.analisis.Informe.PruebaAnalizada;
import co.danielpena.inestables.analisis.Informe.Resumen;
import co.danielpena.inestables.reporte.CasoPrueba;
import co.danielpena.inestables.reporte.Estado;

/** Reglas de diagnóstico. Sin Spring ni base de datos: recibe ejecuciones y devuelve el informe. */
public final class Analizador {

    /** Una ejecución "caída" es la que tiene al menos estos fallos y esta proporción de la suite. */
    static final int CAIDA_MINIMO = 5;
    static final double CAIDA_PROPORCION = 0.5;
    /** Recuperaciones con código distinto que hacen sospechar. Una sola suele ser un arreglo normal. */
    static final int RECUPERACIONES_SOSPECHOSAS = 2;
    /** Si no aparece en estas últimas ejecuciones, la prueba se borró o cambió de nombre. */
    static final int AUSENCIAS_PARA_RETIRAR = 3;

    private record Clave(String clase, String nombre) {
    }

    private record Aparicion(Corrida corrida, CasoPrueba caso, boolean caida) {
        boolean fallo() {
            return caso.estado() == Estado.FALLO;
        }
    }

    private Analizador() {
    }

    /** @param corridas ordenadas de la más antigua a la más reciente */
    public static Informe analizar(List<Corrida> corridas) {
        List<EjecucionResumida> ejecuciones = corridas.stream().map(Analizador::resumir).toList();
        Map<Clave, Aparicion[]> historiales = historiales(corridas, ejecuciones);

        int total = corridas.size();
        int antes = historiales.size();
        historiales.values().removeIf(h -> retirada(h, total));
        int retiradas = antes - historiales.size();

        Map<Clave, Comparacion> tiempos = new LinkedHashMap<>();
        historiales.forEach((clave, h) -> {
            Comparacion comparacion = DetectorLentitud.comparar(duraciones(h));
            if (comparacion != null) {
                tiempos.put(clave, comparacion);
            }
        });
        double factor = DetectorLentitud.factorEntorno(List.copyOf(tiempos.values()));

        List<PruebaAnalizada> pruebas = new ArrayList<>();
        historiales.forEach((clave, h) -> pruebas.add(diagnosticar(clave, h, tiempos.get(clave), factor)));

        Set<Clave> inestables = new HashSet<>();
        pruebas.stream().filter(p -> p.diagnostico() == Diagnostico.INESTABLE)
                .forEach(p -> inestables.add(new Clave(p.clase(), p.nombre())));
        int rojas = (int) ejecuciones.stream().filter(e -> e.fallidas() > 0).count();
        int rojasPorInestables = 0;
        for (int i = 0; i < total; i++) {
            EjecucionResumida e = ejecuciones.get(i);
            if (e.fallidas() > 0 && !e.caida() && corridas.get(i).casos().stream()
                    .filter(c -> c.estado() == Estado.FALLO)
                    .allMatch(c -> inestables.contains(new Clave(c.clase(), c.nombre())))) {
                rojasPorInestables++;
            }
        }

        Resumen resumen = new Resumen(total, pruebas.size(),
                contar(pruebas, Diagnostico.INESTABLE), contar(pruebas, Diagnostico.ROTA),
                contar(pruebas, Diagnostico.SOSPECHOSA),
                (int) pruebas.stream().filter(p -> p.lentitud() != null).count(),
                retiradas, rojas, rojasPorInestables, Math.round(factor * 100) / 100.0);
        List<PruebaAnalizada> porAtender = pruebas.stream()
                .filter(p -> p.diagnostico() != Diagnostico.ESTABLE || p.lentitud() != null)
                .sorted(Comparator.comparing(PruebaAnalizada::diagnostico)
                        .thenComparing(PruebaAnalizada::fallidas, Comparator.reverseOrder())
                        .thenComparing(PruebaAnalizada::clase)
                        .thenComparing(PruebaAnalizada::nombre))
                .toList();
        return new Informe(resumen, ejecuciones, porAtender);
    }

    private static EjecucionResumida resumir(Corrida corrida) {
        int ejecutadas = (int) corrida.casos().stream().filter(c -> c.estado() != Estado.OMITIDA).count();
        int fallidas = (int) corrida.casos().stream().filter(c -> c.estado() == Estado.FALLO).count();
        boolean caida = fallidas >= CAIDA_MINIMO && fallidas >= ejecutadas * CAIDA_PROPORCION;
        return new EjecucionResumida(corrida.id(), corrida.commit(), corrida.fecha(), ejecutadas, fallidas, caida);
    }

    private static Map<Clave, Aparicion[]> historiales(List<Corrida> corridas, List<EjecucionResumida> ejecuciones) {
        Map<Clave, Aparicion[]> historiales = new LinkedHashMap<>();
        for (int i = 0; i < corridas.size(); i++) {
            for (CasoPrueba caso : corridas.get(i).casos()) {
                historiales.computeIfAbsent(new Clave(caso.clase(), caso.nombre()), k -> new Aparicion[corridas.size()])
                        [i] = new Aparicion(corridas.get(i), caso, ejecuciones.get(i).caida());
            }
        }
        return historiales;
    }

    private static boolean retirada(Aparicion[] historial, int total) {
        for (int i = Math.max(0, total - AUSENCIAS_PARA_RETIRAR); i < total; i++) {
            if (historial[i] != null) {
                return false;
            }
        }
        return true;
    }

    private static List<Long> duraciones(Aparicion[] historial) {
        List<Long> duraciones = new ArrayList<>();
        for (Aparicion a : historial) {
            // Un fallo puede cortar antes o esperar un timeout: solo comparan las que pasaron a la primera.
            if (a != null && a.caso().estado() == Estado.PASO && a.caso().milis() != null) {
                duraciones.add(a.caso().milis());
            }
        }
        return duraciones;
    }

    private static PruebaAnalizada diagnosticar(Clave clave, Aparicion[] historial, Comparacion tiempos, double factor) {
        StringBuilder letras = new StringBuilder();
        List<Aparicion> ejecutadas = new ArrayList<>();
        for (Aparicion a : historial) {
            letras.append(a == null ? '-' : a.caso().estado().letra());
            if (a != null && a.caso().estado() != Estado.OMITIDA) {
                ejecutadas.add(a);
            }
        }
        // En una ejecución caída fallan hasta las pruebas sanas: no sirve como evidencia contra ninguna.
        List<Aparicion> confiables = ejecutadas.stream().filter(a -> !a.caida()).toList();

        List<String> evidencias = new ArrayList<>();
        long reintentos = confiables.stream()
                .filter(a -> a.caso().estado() == Estado.PASO_AL_REINTENTAR).count();
        if (reintentos > 0) {
            evidencias.add("Pasó solo al reintentar en " + plural(reintentos, "ejecución", "ejecuciones"));
        }
        List<String> contradictorios = commitsContradictorios(confiables);
        if (!contradictorios.isEmpty()) {
            evidencias.add("Pasó y falló con el mismo código: " + String.join(", ", contradictorios));
        }
        boolean inestable = !evidencias.isEmpty();
        int recuperaciones = recuperaciones(confiables);

        int racha = 0;
        while (racha < ejecutadas.size() && ejecutadas.get(ejecutadas.size() - 1 - racha).fallo()) {
            racha++;
        }
        String fallaDesde = racha == 0 ? null : ejecutadas.get(ejecutadas.size() - racha).corrida().commit();

        Diagnostico diagnostico;
        if (inestable) {
            diagnostico = Diagnostico.INESTABLE;
        } else if (recuperaciones >= RECUPERACIONES_SOSPECHOSAS) {
            diagnostico = Diagnostico.SOSPECHOSA;
            evidencias.add("Falló y se recuperó " + recuperaciones + " veces, con cambios de código de por medio");
        } else if (racha > 0) {
            diagnostico = Diagnostico.ROTA;
            evidencias.add("Falla desde " + corto(fallaDesde) + " (" + plural(racha, "ejecución", "ejecuciones") + ")");
        } else {
            diagnostico = Diagnostico.ESTABLE;
        }

        String ultimoError = null;
        for (Aparicion a : ejecutadas) {
            if (a.caso().mensaje() != null) {
                ultimoError = a.caso().mensaje();
            }
        }
        return new PruebaAnalizada(clave.clase(), clave.nombre(), diagnostico, List.copyOf(evidencias),
                letras.toString(), ejecutadas.size(), (int) ejecutadas.stream().filter(Aparicion::fallo).count(),
                racha, fallaDesde, ultimoError, DetectorLentitud.evaluar(tiempos, factor));
    }

    /** Commits en los que la prueba pasó en una ejecución y falló en otra. */
    private static List<String> commitsContradictorios(List<Aparicion> apariciones) {
        Map<String, Set<Boolean>> porCommit = new LinkedHashMap<>();
        apariciones.forEach(a -> porCommit.computeIfAbsent(a.corrida().commit(), k -> new HashSet<>()).add(a.fallo()));
        return porCommit.entrySet().stream().filter(e -> e.getValue().size() == 2)
                .map(e -> corto(e.getKey())).toList();
    }

    /** Cuenta los tramos de fallos que tienen un resultado bueno antes y otro después. */
    private static int recuperaciones(List<Aparicion> apariciones) {
        int recuperaciones = 0;
        boolean pasoAntes = false;
        boolean fallando = false;
        for (Aparicion a : apariciones) {
            if (a.fallo()) {
                fallando = true;
            } else {
                if (fallando && pasoAntes) {
                    recuperaciones++;
                }
                fallando = false;
                pasoAntes = true;
            }
        }
        return recuperaciones;
    }

    private static int contar(List<PruebaAnalizada> pruebas, Diagnostico diagnostico) {
        return (int) pruebas.stream().filter(p -> p.diagnostico() == diagnostico).count();
    }

    static String corto(String commit) {
        return commit.substring(0, Math.min(7, commit.length()));
    }

    private static String plural(long cantidad, String uno, String varios) {
        return cantidad + " " + (cantidad == 1 ? uno : varios);
    }
}
