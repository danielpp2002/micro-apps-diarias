package co.danielpena.inestables.web;

import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.util.UriComponentsBuilder;

import co.danielpena.inestables.analisis.Informe;
import co.danielpena.inestables.analisis.InformeMarkdown;
import co.danielpena.inestables.registro.EjecucionRepository.RamaRegistrada;
import co.danielpena.inestables.registro.HistorialService;
import co.danielpena.inestables.reporte.CasoPrueba;
import co.danielpena.inestables.reporte.Estado;
import co.danielpena.inestables.reporte.LectorArchivos;
import co.danielpena.inestables.reporte.LectorArchivos.Archivo;

@RestController
@RequestMapping("/api/proyectos")
public class HistorialController {

    private static final MediaType MARKDOWN = new MediaType("text", "markdown", StandardCharsets.UTF_8);

    private final HistorialService historial;
    private final LectorArchivos lector;

    public HistorialController(HistorialService historial, LectorArchivos lector) {
        this.historial = historial;
        this.lector = lector;
    }

    public record EjecucionRegistrada(long id, int pruebas, long fallidas, long reintentadas, long omitidas) {
    }

    @GetMapping
    public List<RamaRegistrada> proyectos() {
        return historial.ramas();
    }

    @PostMapping("/{proyecto}/ejecuciones")
    public ResponseEntity<EjecucionRegistrada> registrar(@PathVariable String proyecto,
                                                         @RequestParam String commit,
                                                         @RequestParam(defaultValue = "main") String rama,
                                                         @RequestParam(required = false) String identificador,
                                                         @RequestParam(required = false) String fecha,
                                                         @RequestParam("archivos") List<MultipartFile> archivos)
            throws IOException {
        List<Archivo> contenidos = new ArrayList<>();
        for (MultipartFile archivo : archivos) {
            String nombre = archivo.getOriginalFilename();
            contenidos.add(new Archivo(nombre == null ? "" : nombre, archivo.getBytes()));
        }
        List<CasoPrueba> casos = lector.leer(contenidos);
        long id = historial.registrar(proyecto, rama, commit, identificador, leerFecha(fecha), casos);
        URI informe = UriComponentsBuilder.fromPath("/api/proyectos/{proyecto}/informe")
                .queryParam("rama", "{rama}").encode().buildAndExpand(proyecto, rama.strip()).toUri();
        return ResponseEntity.created(informe).body(new EjecucionRegistrada(id, casos.size(),
                contar(casos, Estado.FALLO), contar(casos, Estado.PASO_AL_REINTENTAR), contar(casos, Estado.OMITIDA)));
    }

    @GetMapping("/{proyecto}/informe")
    public Informe informe(@PathVariable String proyecto,
                           @RequestParam(defaultValue = "main") String rama,
                           @RequestParam(defaultValue = "30") int ventana) {
        return historial.informe(proyecto, rama, ventana);
    }

    @GetMapping("/{proyecto}/informe.md")
    public ResponseEntity<String> informeMarkdown(@PathVariable String proyecto,
                                                  @RequestParam(defaultValue = "main") String rama,
                                                  @RequestParam(defaultValue = "30") int ventana) {
        return ResponseEntity.ok().contentType(MARKDOWN)
                .body(InformeMarkdown.escribir(proyecto, rama, historial.informe(proyecto, rama, ventana)));
    }

    private static Instant leerFecha(String fecha) {
        if (fecha == null || fecha.isBlank()) {
            return null;
        }
        try {
            return OffsetDateTime.parse(fecha.strip()).toInstant();
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("fecha: usa el formato 2026-12-29T08:00:00-05:00");
        }
    }

    private static long contar(List<CasoPrueba> casos, Estado estado) {
        return casos.stream().filter(c -> c.estado() == estado).count();
    }
}
