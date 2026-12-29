package co.danielpena.parqueadero;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.context.annotation.Bean;

import java.time.Clock;

@SpringBootApplication
@ConfigurationPropertiesScan
public class ParqueaderoApplication {

    public static void main(String[] args) {
        SpringApplication.run(ParqueaderoApplication.class, args);
    }

    /** Reloj inyectable para poder probar vencimientos de SOAT y revisión técnico-mecánica. */
    @Bean
    Clock clock() {
        return Clock.systemDefaultZone();
    }
}
