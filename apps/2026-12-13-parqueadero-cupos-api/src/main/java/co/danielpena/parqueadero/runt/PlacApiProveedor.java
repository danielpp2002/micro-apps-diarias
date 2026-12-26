package co.danielpena.parqueadero.runt;

import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.stream.StreamSupport;

/**
 * Consulta el RUNT a través de PlacApi (https://placapi.com), un intermediario de pago.
 * Pide placa y documento del propietario, igual que la consulta ciudadana.
 */
public class PlacApiProveedor implements ProveedorRunt {

    private static final DateTimeFormatter DD_MM_YYYY = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final RestClient http;

    public PlacApiProveedor(RestClient http) {
        this.http = http;
    }

    @Override
    public boolean habilitado() {
        return true;
    }

    @Override
    public String nombre() {
        return "PlacApi";
    }

    @Override
    public DatosRunt consultar(String placa, String tipoDocumento, String documento) {
        JsonNode respuesta;
        try {
            respuesta = http.post()
                    .uri("/consulta")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("placa", placa, "docType", tipoDocumento, "docNumber", documento))
                    .retrieve()
                    .body(JsonNode.class);
        } catch (RestClientResponseException e) {
            throw traducirError(e.getStatusCode(), e.getResponseBodyAsString());
        } catch (ResourceAccessException e) {
            throw new ConsultaRuntException("No pudimos conectarnos con el servicio del RUNT. Intenta de nuevo.", false);
        }
        if (respuesta == null || !respuesta.hasNonNull("data")) {
            throw new ConsultaRuntException("El RUNT no devolvió datos para esa placa", true);
        }
        return convertir(respuesta.get("data"));
    }

    static DatosRunt convertir(JsonNode data) {
        JsonNode info = data.path("informacionGeneral");
        return new DatosRunt(
                texto(info, "marca"),
                texto(info, "linea"),
                Optional.ofNullable(texto(info, "modelo")).map(PlacApiProveedor::entero).orElse(null),
                texto(info, "color"),
                texto(info, "tipoServicio"),
                texto(info, "claseVehiculo"),
                texto(info, "estadoDelVehiculo"),
                ultimoVencimiento(data.path("soat")),
                ultimoVencimiento(data.path("tecnoMecanica")));
    }

    /** De todo el historial, la fecha de vencimiento más lejana es la vigente. */
    static LocalDate ultimoVencimiento(JsonNode lista) {
        if (!lista.isArray()) {
            return null;
        }
        return StreamSupport.stream(lista.spliterator(), false)
                .map(n -> fecha(texto(n, "fechaVencimiento")))
                .filter(Objects::nonNull)
                .max(Comparator.naturalOrder())
                .orElse(null);
    }

    static LocalDate fecha(String valor) {
        if (valor == null || valor.isBlank()) {
            return null;
        }
        try {
            return valor.contains("/") ? LocalDate.parse(valor.trim(), DD_MM_YYYY) : LocalDate.parse(valor.trim().substring(0, 10));
        } catch (RuntimeException e) {
            return null;
        }
    }

    private static String texto(JsonNode n, String campo) {
        JsonNode v = n.get(campo);
        return v == null || v.isNull() || v.asText().isBlank() ? null : v.asText().trim();
    }

    private static Integer entero(String s) {
        try {
            return Integer.valueOf(s.replaceAll("\\D", ""));
        } catch (NumberFormatException e) {
            return null;
        }
    }

    static ConsultaRuntException traducirError(HttpStatusCode estado, String cuerpo) {
        String c = cuerpo == null ? "" : cuerpo;
        return switch (estado.value()) {
            case 400 -> new ConsultaRuntException("Revisa la placa y el documento", true);
            case 404 -> c.contains("propietario_no_coincide")
                    ? new ConsultaRuntException("La cédula no corresponde al propietario actual del vehículo", true)
                    : c.contains("vehiculo_no_registrado")
                    ? new ConsultaRuntException("Esa placa no está registrada en el RUNT", true)
                    : new ConsultaRuntException("El RUNT no devolvió datos para esa placa y documento", true);
            case 401 -> new ConsultaRuntException("La API key de la consulta automática no es válida", false);
            case 402 -> new ConsultaRuntException("Se acabaron los créditos de la consulta automática", false);
            case 429 -> new ConsultaRuntException("Demasiadas consultas seguidas. Espera un momento.", false);
            default -> new ConsultaRuntException("El RUNT no respondió. Intenta más tarde.", false);
        };
    }
}
