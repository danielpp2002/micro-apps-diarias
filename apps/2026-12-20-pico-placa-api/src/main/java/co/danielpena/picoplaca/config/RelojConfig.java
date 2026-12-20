package co.danielpena.picoplaca.config;

import java.time.Clock;
import java.time.ZoneId;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Reloj inyectable: la hora "actual" siempre es la de Colombia y los tests la pueden fijar. */
@Configuration
public class RelojConfig {

    public static final ZoneId ZONA_COLOMBIA = ZoneId.of("America/Bogota");

    @Bean
    public Clock reloj() {
        return Clock.system(ZONA_COLOMBIA);
    }
}
