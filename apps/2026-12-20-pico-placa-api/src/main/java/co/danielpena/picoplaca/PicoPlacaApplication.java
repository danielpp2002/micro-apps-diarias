package co.danielpena.picoplaca;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class PicoPlacaApplication {

    public static void main(String[] args) {
        SpringApplication.run(PicoPlacaApplication.class, args);
    }
}
