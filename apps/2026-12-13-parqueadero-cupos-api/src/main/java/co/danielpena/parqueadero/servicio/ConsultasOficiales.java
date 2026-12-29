package co.danielpena.parqueadero.servicio;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** Enlaces a las consultas públicas y gratuitas que hace el encargado del parqueadero. */
@ConfigurationProperties(prefix = "consultas-oficiales")
public record ConsultasOficiales(String runt, String simit) {
}
