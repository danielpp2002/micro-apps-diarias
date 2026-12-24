package co.danielpena.turnos;

import java.time.Clock;
import java.time.ZoneId;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
public class TurnosApplication {

    public static final ZoneId ZONA_COLOMBIA = ZoneId.of("America/Bogota");

    public static void main(String[] args) {
        SpringApplication.run(TurnosApplication.class, args);
    }

    /** Reloj inyectable: los tests lo fijan para que el calendario generado sea siempre igual. */
    @Bean
    Clock reloj() {
        return Clock.system(ZONA_COLOMBIA);
    }
}
