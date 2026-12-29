package co.danielpena.picoplaca.web;

import java.time.LocalDateTime;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.TemporalAccessor;

import org.springframework.core.convert.converter.Converter;
import org.springframework.stereotype.Component;

import co.danielpena.picoplaca.config.RelojConfig;

/**
 * Lee fechas ISO 8601 como hora de Colombia. Si el texto trae zona o desfase (por ejemplo la {@code Z} de
 * {@code toISOString()} en JavaScript) se convierte; si no trae, ya se entiende como hora local.
 */
@Component
public class FechaHoraColombiaConverter implements Converter<String, LocalDateTime> {

    @Override
    public LocalDateTime convert(String texto) {
        if (texto.isBlank()) {
            return null;
        }
        TemporalAccessor fecha = DateTimeFormatter.ISO_DATE_TIME
                .parseBest(texto.trim(), ZonedDateTime::from, LocalDateTime::from);
        return fecha instanceof ZonedDateTime conZona
                ? conZona.withZoneSameInstant(RelojConfig.ZONA_COLOMBIA).toLocalDateTime()
                : (LocalDateTime) fecha;
    }
}
