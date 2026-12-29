package co.danielpena.inestables;

import java.time.Clock;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
public class InestablesApplication {

    public static void main(String[] args) {
        SpringApplication.run(InestablesApplication.class, args);
    }

    /** Reloj inyectable: se usa cuando la ejecución llega sin fecha. */
    @Bean
    Clock reloj() {
        return Clock.systemUTC();
    }
}
