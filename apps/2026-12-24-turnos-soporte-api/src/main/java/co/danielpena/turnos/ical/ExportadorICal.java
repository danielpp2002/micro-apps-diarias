package co.danielpena.turnos.ical;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.UUID;

import org.springframework.stereotype.Component;

import co.danielpena.turnos.TurnosApplication;
import co.danielpena.turnos.plan.Plan;
import co.danielpena.turnos.plan.Plan.Guardia;

/** Convierte un plan en un calendario iCalendar (RFC 5545) que abren Google Calendar, Outlook y Apple. */
@Component
public class ExportadorICal {

    private static final int MAXIMO_BYTES_POR_LINEA = 75;
    private static final DateTimeFormatter UTC =
            DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'", Locale.ROOT).withZone(ZoneOffset.UTC);

    private final Clock reloj;

    public ExportadorICal(Clock reloj) {
        this.reloj = reloj;
    }

    /** @param persona si no es {@code null}, exporta solo las guardias de esa persona */
    public String exportar(Plan plan, String persona) {
        if (persona != null && plan.resumen().stream().noneMatch(r -> r.persona().equals(persona))) {
            throw new IllegalArgumentException("La persona '" + persona + "' no está en el plan");
        }
        StringBuilder ical = new StringBuilder();
        linea(ical, "BEGIN:VCALENDAR");
        linea(ical, "VERSION:2.0");
        linea(ical, "PRODID:-//Daniel Pena//Turnos de soporte//ES");
        linea(ical, "CALSCALE:GREGORIAN");
        linea(ical, "METHOD:PUBLISH");
        linea(ical, "X-WR-CALNAME:" + escapar("Guardias " + plan.equipo()));
        for (Guardia guardia : plan.guardias()) {
            if (guardia.persona() != null && (persona == null || persona.equals(guardia.persona()))) {
                evento(ical, plan, guardia);
            }
        }
        linea(ical, "END:VCALENDAR");
        return ical.toString();
    }

    private void evento(StringBuilder ical, Plan plan, Guardia guardia) {
        String descripcion = "Equipo: " + plan.equipo() + "\nPuntos: " + guardia.puntos()
                + (guardia.festivo() == null ? "" : "\nFestivo: " + guardia.festivo());
        linea(ical, "BEGIN:VEVENT");
        linea(ical, "UID:" + uid(plan.equipo(), guardia.fecha()));
        linea(ical, "DTSTAMP:" + UTC.format(reloj.instant()));
        linea(ical, "DTSTART:" + UTC.format(cambio(plan, guardia.fecha())));
        linea(ical, "DTEND:" + UTC.format(cambio(plan, guardia.fecha().plusDays(1))));
        linea(ical, "SUMMARY:" + escapar("Guardia de soporte: " + guardia.persona()));
        linea(ical, "DESCRIPTION:" + escapar(descripcion));
        linea(ical, "TRANSP:TRANSPARENT");
        linea(ical, "END:VEVENT");
    }

    private static Instant cambio(Plan plan, LocalDate fecha) {
        return fecha.atTime(plan.horaCambio()).atZone(TurnosApplication.ZONA_COLOMBIA).toInstant();
    }

    /** El mismo equipo y día siempre dan el mismo UID: identifica la guardia aunque cambie la persona. */
    private static String uid(String equipo, LocalDate fecha) {
        byte[] clave = (equipo + "|" + fecha).getBytes(StandardCharsets.UTF_8);
        return UUID.nameUUIDFromBytes(clave) + "@turnos-soporte";
    }

    static String escapar(String texto) {
        return texto.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,")
                .replaceAll("\\R", "\\\\n");
    }

    /** Escribe una línea plegada a 75 bytes en UTF-8, sin partir una tilde ni un emoji por la mitad. */
    static void linea(StringBuilder ical, String contenido) {
        int bytes = 0;
        for (int i = 0; i < contenido.length(); ) {
            int punto = contenido.codePointAt(i);
            String caracter = Character.toString(punto);
            int ancho = caracter.getBytes(StandardCharsets.UTF_8).length;
            if (bytes + ancho > MAXIMO_BYTES_POR_LINEA) {
                ical.append("\r\n ");
                bytes = 1;
            }
            ical.append(caracter);
            bytes += ancho;
            i += Character.charCount(punto);
        }
        ical.append("\r\n");
    }
}
