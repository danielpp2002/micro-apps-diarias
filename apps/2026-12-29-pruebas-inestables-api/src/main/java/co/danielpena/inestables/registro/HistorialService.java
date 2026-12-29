package co.danielpena.inestables.registro;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import co.danielpena.inestables.analisis.Analizador;
import co.danielpena.inestables.analisis.Corrida;
import co.danielpena.inestables.analisis.Informe;
import co.danielpena.inestables.registro.EjecucionRepository.RamaRegistrada;
import co.danielpena.inestables.registro.ResultadoRepository.Fila;
import co.danielpena.inestables.reporte.CasoPrueba;

@Service
public class HistorialService {

    public static final int VENTANA_MAXIMA = 100;

    private static final Pattern PROYECTO = Pattern.compile("[A-Za-z0-9._-]{1,60}");
    private static final Pattern COMMIT = Pattern.compile("[0-9a-f]{7,40}");

    private final EjecucionRepository ejecuciones;
    private final ResultadoRepository resultados;
    private final Clock reloj;

    public HistorialService(EjecucionRepository ejecuciones, ResultadoRepository resultados, Clock reloj) {
        this.ejecuciones = ejecuciones;
        this.resultados = resultados;
        this.reloj = reloj;
    }

    public static class EjecucionRepetidaException extends RuntimeException {
        public EjecucionRepetidaException(String identificador) {
            super("La ejecución '" + identificador + "' ya está registrada en este proyecto");
        }
    }

    public static class SinHistorialException extends RuntimeException {
        public SinHistorialException(String proyecto, String rama) {
            super("No hay ejecuciones de la rama '" + rama + "' en el proyecto '" + proyecto + "'");
        }
    }

    @Transactional
    public long registrar(String proyecto, String rama, String commit, String identificador, Instant fecha,
                          List<CasoPrueba> casos) {
        String sha = commit.strip().toLowerCase(Locale.ROOT);
        exigir(PROYECTO.matcher(proyecto).matches(),
                "proyecto: usa hasta 60 letras, números, puntos o guiones");
        exigir(COMMIT.matcher(sha).matches(), "commit: debe ser un SHA de Git de 7 a 40 caracteres");
        exigir(!rama.isBlank() && rama.length() <= 200, "rama: debe tener entre 1 y 200 caracteres");
        String clave = identificador == null || identificador.isBlank() ? null : identificador.strip();
        exigir(clave == null || clave.length() <= 100, "identificador: máximo 100 caracteres");
        if (clave != null && ejecuciones.existsByProyectoAndIdentificador(proyecto, clave)) {
            throw new EjecucionRepetidaException(clave);
        }
        Instant momento = (fecha == null ? reloj.instant() : fecha).truncatedTo(ChronoUnit.MILLIS);
        Ejecucion ejecucion = ejecuciones.save(new Ejecucion(proyecto, rama.strip(), sha, clave, momento));
        resultados.saveAll(casos.stream().map(c -> new Resultado(ejecucion, c)).toList());
        return ejecucion.getId();
    }

    @Transactional(readOnly = true)
    public Informe informe(String proyecto, String rama, int ventana) {
        exigir(ventana >= 1 && ventana <= VENTANA_MAXIMA, "ventana: debe estar entre 1 y " + VENTANA_MAXIMA);
        List<Ejecucion> recientes = new ArrayList<>(
                ejecuciones.findByProyectoAndRamaOrderByFechaDescIdDesc(proyecto, rama, Limit.of(ventana)));
        if (recientes.isEmpty()) {
            throw new SinHistorialException(proyecto, rama);
        }
        Collections.reverse(recientes);
        Map<Long, List<CasoPrueba>> casos = resultados
                .deEjecuciones(recientes.stream().map(Ejecucion::getId).toList()).stream()
                .collect(Collectors.groupingBy(Fila::ejecucionId, Collectors.mapping(Fila::caso, Collectors.toList())));
        return Analizador.analizar(recientes.stream()
                .map(e -> new Corrida(e.getId(), e.getCommit(), e.getFecha(), casos.getOrDefault(e.getId(), List.of())))
                .toList());
    }

    @Transactional(readOnly = true)
    public List<RamaRegistrada> ramas() {
        return ejecuciones.ramas();
    }

    private static void exigir(boolean condicion, String mensaje) {
        if (!condicion) {
            throw new IllegalArgumentException(mensaje);
        }
    }
}
