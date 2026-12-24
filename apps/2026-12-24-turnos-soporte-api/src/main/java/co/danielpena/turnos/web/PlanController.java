package co.danielpena.turnos.web;

import java.nio.charset.StandardCharsets;

import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import co.danielpena.turnos.ical.ExportadorICal;
import co.danielpena.turnos.plan.Plan;
import co.danielpena.turnos.plan.Planificador;
import co.danielpena.turnos.plan.SolicitudPlan;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/planes")
public class PlanController {

    private static final MediaType CALENDARIO = new MediaType("text", "calendar", StandardCharsets.UTF_8);

    private final Planificador planificador;
    private final ExportadorICal exportador;

    public PlanController(Planificador planificador, ExportadorICal exportador) {
        this.planificador = planificador;
        this.exportador = exportador;
    }

    @PostMapping
    public Plan planificar(@Valid @RequestBody SolicitudPlan solicitud) {
        return planificador.planificar(solicitud);
    }

    @PostMapping("/ical")
    public ResponseEntity<byte[]> exportar(@Valid @RequestBody SolicitudPlan solicitud,
                                           @RequestParam(required = false) String persona) {
        String ical = exportador.exportar(planificador.planificar(solicitud), persona);
        return ResponseEntity.ok()
                .contentType(CALENDARIO)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename("guardias.ics").build().toString())
                .body(ical.getBytes(StandardCharsets.UTF_8));
    }
}
