package co.danielpena.parqueadero.runt;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import java.time.Duration;

@Configuration
public class RuntConfig {

    /** Sin API key la app funciona en modo manual; con API key consulta el RUNT por PlacApi. */
    @Bean
    ProveedorRunt proveedorRunt(@Value("${runt.placapi.api-key:}") String apiKey,
                                @Value("${runt.placapi.url:https://placapi.com/api}") String url,
                                RestClient.Builder builder) {
        if (apiKey == null || apiKey.isBlank()) {
            return new RuntDeshabilitado();
        }
        SimpleClientHttpRequestFactory fabrica = new SimpleClientHttpRequestFactory();
        fabrica.setConnectTimeout(Duration.ofSeconds(10));
        fabrica.setReadTimeout(Duration.ofSeconds(60));
        return new PlacApiProveedor(builder
                .baseUrl(url)
                .defaultHeader("x-api-key", apiKey)
                .requestFactory(fabrica)
                .build());
    }
}
