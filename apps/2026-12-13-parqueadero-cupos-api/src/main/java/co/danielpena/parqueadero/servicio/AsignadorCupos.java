package co.danielpena.parqueadero.servicio;

import co.danielpena.parqueadero.dominio.Cupo;
import co.danielpena.parqueadero.dominio.Solicitud;
import co.danielpena.parqueadero.dominio.TipoVehiculo;
import co.danielpena.parqueadero.dominio.Vehiculo;
import co.danielpena.parqueadero.servicio.ResultadoAsignacion.Asignado;
import co.danielpena.parqueadero.servicio.ResultadoAsignacion.EnEspera;
import co.danielpena.parqueadero.servicio.ResultadoAsignacion.NoElegible;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Deque;
import java.util.EnumMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;

/**
 * Algoritmo de asignación, sin Spring ni base de datos.
 *
 * <ol>
 *   <li>Descarta solicitudes sin vehículo registrado, sin autorización de datos, sin verificar en el RUNT
 *       o con SOAT o revisión técnico-mecánica vencidos.</li>
 *   <li>Ordena por puntaje (mayor primero) y, si empatan, por fecha de solicitud (primero en llegar).</li>
 *   <li>Los cupos preferenciales se asignan solo a personas con discapacidad (Ley 361 de 1997).</li>
 *   <li>Luego se reparten los cupos normales en orden; quien no alcanza queda en lista de espera.</li>
 * </ol>
 */
public class AsignadorCupos {

    private static final Comparator<Candidato> ORDEN = Comparator
            .comparingInt((Candidato c) -> c.puntaje().total()).reversed()
            .thenComparing(c -> c.solicitud().getFechaSolicitud())
            .thenComparing(c -> c.solicitud().getId(), Comparator.nullsLast(Comparator.naturalOrder()));

    private final CalculadoraPrioridad calculadora;

    public AsignadorCupos(CalculadoraPrioridad calculadora) {
        this.calculadora = calculadora;
    }

    public ResultadoAsignacion asignar(List<Solicitud> solicitudes, Function<String, Vehiculo> buscarVehiculo,
                                       List<Cupo> cupos, LocalDate hoy, LocalDateTime ahora) {
        List<NoElegible> noElegibles = new ArrayList<>();
        Map<String, Candidato> porPlaca = new LinkedHashMap<>();

        for (Solicitud s : solicitudes) {
            Vehiculo v = buscarVehiculo.apply(s.getPlaca());
            String razon = razonNoElegible(v, hoy);
            if (razon != null) {
                noElegibles.add(new NoElegible(s.getPlaca(), s.getSolicitanteNombre(), razon));
                continue;
            }
            Candidato nuevo = new Candidato(s, v.getTipo(), calculadora.calcular(s));
            Candidato previo = porPlaca.get(s.getPlaca());
            if (previo == null || ORDEN.compare(nuevo, previo) < 0) {
                if (previo != null) {
                    noElegibles.add(new NoElegible(previo.placa(), previo.solicitud().getSolicitanteNombre(),
                            "Placa repetida: se tomó la solicitud con más prioridad"));
                }
                porPlaca.put(s.getPlaca(), nuevo);
            } else {
                noElegibles.add(new NoElegible(s.getPlaca(), s.getSolicitanteNombre(),
                        "Placa repetida: se tomó la solicitud con más prioridad"));
            }
        }

        List<Candidato> ordenados = new ArrayList<>(porPlaca.values());
        ordenados.sort(ORDEN);

        Map<TipoVehiculo, Deque<Cupo>> preferenciales = new EnumMap<>(TipoVehiculo.class);
        Map<TipoVehiculo, Deque<Cupo>> normales = new EnumMap<>(TipoVehiculo.class);
        cupos.stream().sorted(Comparator.comparing(Cupo::getCodigo)).forEach(c ->
                (c.isPreferencial() ? preferenciales : normales)
                        .computeIfAbsent(c.getTipo(), t -> new ArrayDeque<>()).add(c));

        List<Asignado> asignados = new ArrayList<>();
        Set<String> conCupo = new HashSet<>();

        // Ronda 1: cupos preferenciales, solo para personas con discapacidad.
        for (Candidato c : ordenados) {
            if (c.solicitud().isDiscapacidad()) {
                Cupo cupo = sacar(preferenciales, c.tipo());
                if (cupo != null) {
                    asignados.add(asignado(cupo, c));
                    conCupo.add(c.placa());
                }
            }
        }

        // Ronda 2: cupos normales para todos los demás, en orden de prioridad.
        List<EnEspera> espera = new ArrayList<>();
        for (Candidato c : ordenados) {
            if (conCupo.contains(c.placa())) {
                continue;
            }
            Cupo cupo = sacar(normales, c.tipo());
            if (cupo != null) {
                asignados.add(asignado(cupo, c));
            } else {
                espera.add(new EnEspera(espera.size() + 1, c.placa(), c.tipo(),
                        c.solicitud().getSolicitanteNombre(), c.puntaje().total(), c.puntaje().motivos()));
            }
        }

        List<String> libres = new ArrayList<>();
        preferenciales.values().forEach(q -> q.forEach(c -> libres.add(c.getCodigo())));
        normales.values().forEach(q -> q.forEach(c -> libres.add(c.getCodigo())));
        libres.sort(null);
        asignados.sort(Comparator.comparing(Asignado::cupo));

        return new ResultadoAsignacion(ahora, asignados, espera, noElegibles, libres);
    }

    static String razonNoElegible(Vehiculo v, LocalDate hoy) {
        if (v == null) {
            return "Vehículo no registrado";
        }
        if (!v.isAutorizaTratamientoDatos()) {
            return "Falta la autorización de tratamiento de datos";
        }
        if (v.getVerificadoEnRunt() == null) {
            return "Pendiente de verificar en el RUNT";
        }
        if (v.getSoatVence() == null || v.getSoatVence().isBefore(hoy)) {
            return v.getSoatVence() == null ? "Sin fecha de SOAT registrada" : "SOAT vencido desde " + v.getSoatVence();
        }
        if (v.getTecnomecanicaVence() != null && v.getTecnomecanicaVence().isBefore(hoy)) {
            return "Revisión técnico-mecánica vencida desde " + v.getTecnomecanicaVence();
        }
        return null;
    }

    private static Cupo sacar(Map<TipoVehiculo, Deque<Cupo>> cupos, TipoVehiculo tipo) {
        Deque<Cupo> cola = cupos.get(tipo);
        return cola == null ? null : cola.pollFirst();
    }

    private static Asignado asignado(Cupo cupo, Candidato c) {
        return new Asignado(cupo.getCodigo(), cupo.isPreferencial(), c.placa(), c.tipo(),
                c.solicitud().getSolicitanteNombre(), c.puntaje().total(), c.puntaje().motivos());
    }

    private record Candidato(Solicitud solicitud, TipoVehiculo tipo, Puntaje puntaje) {
        String placa() {
            return solicitud.getPlaca();
        }
    }
}
