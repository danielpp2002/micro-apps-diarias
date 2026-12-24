package co.danielpena.turnos.plan;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.format.TextStyle;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;

import co.danielpena.turnos.festivos.Festivo;
import co.danielpena.turnos.festivos.FestivosColombia;
import co.danielpena.turnos.plan.Plan.Guardia;
import co.danielpena.turnos.plan.Plan.Resumen;
import co.danielpena.turnos.plan.SolicitudPlan.Ausencia;
import co.danielpena.turnos.plan.SolicitudPlan.Persona;

/** Traduce la solicitud a índices para el {@link Asignador} y arma la respuesta con fechas y nombres. */
@Service
public class Planificador {

    static final int MAXIMO_DIAS = 92;
    private static final Locale ESPANOL = new Locale("es", "CO");

    private final FestivosColombia festivos;

    public Planificador(FestivosColombia festivos) {
        this.festivos = festivos;
    }

    public Plan planificar(SolicitudPlan solicitud) {
        validar(solicitud);
        List<LocalDate> fechas = solicitud.inicio().datesUntil(solicitud.fin().plusDays(1)).toList();
        List<Persona> personas = solicitud.personas();
        int descanso = solicitud.descansoDias();

        boolean[][] disponible = new boolean[personas.size()][fechas.size()];
        double[] diasSinAusencia = new double[personas.size()];
        for (int p = 0; p < personas.size(); p++) {
            for (int d = 0; d < fechas.size(); d++) {
                boolean ausente = ausenciaEn(personas.get(p), fechas.get(d)) != null;
                disponible[p][d] = !ausente && !descansaDelPlanAnterior(personas.get(p), fechas.get(d), descanso);
                diasSinAusencia[p] += ausente ? 0 : 1;
            }
        }
        TipoDia[] tipos = fechas.stream().map(this::tipo).toArray(TipoDia[]::new);
        int[] puntos = new int[fechas.size()];
        for (int d = 0; d < puntos.length; d++) {
            puntos[d] = solicitud.puntos().de(tipos[d]);
        }
        double[] saldoPrevio = personas.stream().mapToDouble(Persona::saldoPrevio).toArray();

        Asignador asignador = new Asignador(disponible, puntos, diasSinAusencia, saldoPrevio, descanso);
        int[] asignacion = asignador.asignar();

        List<Guardia> guardias = new ArrayList<>();
        for (int d = 0; d < asignacion.length; d++) {
            LocalDate fecha = fechas.get(d);
            boolean cubierto = asignacion[d] != Asignador.NADIE;
            guardias.add(new Guardia(fecha, fecha.getDayOfWeek().getDisplayName(TextStyle.FULL, ESPANOL), tipos[d],
                    nombreFestivo(fecha), puntos[d],
                    cubierto ? personas.get(asignacion[d]).nombre() : null,
                    cubierto ? null : motivoSinCubrir(personas, fecha)));
        }
        return new Plan(solicitud.equipo().strip(), solicitud.inicio(), solicitud.fin(), solicitud.horaCambio(),
                guardias, resumir(personas, guardias, asignador.cuotas(asignacion)),
                guardias.stream().filter(g -> g.persona() == null).map(Guardia::fecha).toList());
    }

    private static void validar(SolicitudPlan solicitud) {
        LocalDate inicio = solicitud.inicio();
        LocalDate fin = solicitud.fin();
        if (fin.isBefore(inicio)) {
            throw new IllegalArgumentException("La fecha final no puede ser anterior a la inicial");
        }
        if (ChronoUnit.DAYS.between(inicio, fin) >= MAXIMO_DIAS) {
            throw new IllegalArgumentException("El plan admite máximo " + MAXIMO_DIAS + " días");
        }
        Set<String> nombres = new HashSet<>();
        for (Persona persona : solicitud.personas()) {
            if (!nombres.add(persona.nombre().toLowerCase(ESPANOL))) {
                throw new IllegalArgumentException("La persona '" + persona.nombre() + "' está repetida");
            }
            if (persona.ultimaGuardia() != null && !persona.ultimaGuardia().isBefore(inicio)) {
                throw new IllegalArgumentException("La última guardia de " + persona.nombre()
                        + " debe ser anterior al inicio del plan");
            }
            for (Ausencia ausencia : persona.ausencias()) {
                if (ausencia.hasta().isBefore(ausencia.desde())) {
                    throw new IllegalArgumentException("Una ausencia de " + persona.nombre()
                            + " termina antes de empezar");
                }
            }
        }
    }

    private static Ausencia ausenciaEn(Persona persona, LocalDate fecha) {
        return persona.ausencias().stream().filter(a -> a.incluye(fecha)).findFirst().orElse(null);
    }

    private static boolean descansaDelPlanAnterior(Persona persona, LocalDate fecha, int descanso) {
        return persona.ultimaGuardia() != null && !fecha.isAfter(persona.ultimaGuardia().plusDays(descanso));
    }

    private TipoDia tipo(LocalDate fecha) {
        if (fecha.getDayOfWeek() == DayOfWeek.SUNDAY || festivos.esFestivo(fecha)) {
            return TipoDia.DOMINGO_FESTIVO;
        }
        return fecha.getDayOfWeek() == DayOfWeek.SATURDAY ? TipoDia.SABADO : TipoDia.HABIL;
    }

    private String nombreFestivo(LocalDate fecha) {
        return festivos.delAnio(fecha.getYear()).stream()
                .filter(f -> f.fecha().equals(fecha)).map(Festivo::nombre).findFirst().orElse(null);
    }

    private static String motivoSinCubrir(List<Persona> personas, LocalDate fecha) {
        return personas.stream().map(persona -> {
            Ausencia ausencia = ausenciaEn(persona, fecha);
            return persona.nombre() + ": " + (ausencia == null ? "descanso entre guardias" : ausencia.motivo());
        }).collect(Collectors.joining("; "));
    }

    private static List<Resumen> resumir(List<Persona> personas, List<Guardia> guardias, double[] cuotas) {
        List<Resumen> resumen = new ArrayList<>();
        for (int p = 0; p < personas.size(); p++) {
            Persona persona = personas.get(p);
            List<Guardia> suyas = guardias.stream().filter(g -> persona.nombre().equals(g.persona())).toList();
            int puntos = suyas.stream().mapToInt(Guardia::puntos).sum();
            resumen.add(new Resumen(persona.nombre(), suyas.size(), contar(suyas, TipoDia.HABIL),
                    contar(suyas, TipoDia.SABADO), contar(suyas, TipoDia.DOMINGO_FESTIVO), puntos,
                    redondear(cuotas[p]), persona.saldoPrevio(),
                    redondear(persona.saldoPrevio() + puntos - cuotas[p]),
                    suyas.isEmpty() ? persona.ultimaGuardia() : suyas.get(suyas.size() - 1).fecha()));
        }
        return resumen;
    }

    private static int contar(List<Guardia> guardias, TipoDia tipo) {
        return (int) guardias.stream().filter(g -> g.tipo() == tipo).count();
    }

    private static double redondear(double valor) {
        return Math.round(valor * 100) / 100.0;
    }
}
