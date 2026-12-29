package co.danielpena.inestables.registro;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import co.danielpena.inestables.reporte.CasoPrueba;
import co.danielpena.inestables.reporte.Estado;

/** Historial inventado de una tienda, con un ejemplo de cada diagnóstico. Solo con el perfil demo. */
@Component
@Profile("demo")
public class DatosDemo implements ApplicationRunner {

    static final int EJECUCIONES = 20;
    private static final Instant INICIO = Instant.parse("2026-12-01T13:00:00Z");

    private final HistorialService historial;

    public DatosDemo(HistorialService historial) {
        this.historial = historial;
    }

    @Override
    public void run(ApplicationArguments args) {
        for (int i = 0; i < EJECUCIONES; i++) {
            // La ejecución 8 repite el commit de la 7, y la 13 el de la 12.
            int cambio = i == 8 || i == 13 ? i - 1 : i;
            String commit = String.format("%07x", 0xa1b2c3 + cambio * 0x1357);
            historial.registrar("tienda-demo", "main", commit, "demo-" + i, INICIO.plus(i, ChronoUnit.DAYS), casos(i));
        }
    }

    private static List<CasoPrueba> casos(int i) {
        boolean caida = i == 12;
        List<CasoPrueba> casos = new ArrayList<>();
        for (String nombre : List.of("agregaProducto", "quitaProducto", "calculaIva", "aplicaCupon",
                "rechazaCuponVencido", "vaciaCarrito", "guardaCarrito", "recuperaCarrito")) {
            casos.add(caso("CarritoTest", nombre, caida ? Estado.FALLO : Estado.PASO, 40 + i % 3,
                    "Connection refused: localhost:5432"));
        }
        casos.add(caso("PagoTest", "confirmaElPago",
                caida || i == 7 || i == 16 ? Estado.FALLO : i == 4 || i == 10 ? Estado.PASO_AL_REINTENTAR : Estado.PASO,
                900 + i % 4 * 15, "Timeout esperando la respuesta de la pasarela (5000 ms)"));
        casos.add(caso("EnvioTest", "calculaFechaDeEntrega", caida || i >= 17 ? Estado.FALLO : Estado.PASO,
                60, "expected: <2026-12-21> but was: <2026-12-20>"));
        casos.add(caso("CorreoTest", "enviaConfirmacion", caida || i == 3 || i == 9 ? Estado.FALLO : Estado.PASO,
                120, "expected: <1> but was: <0>"));
        casos.add(caso("BuscadorTest", "filtraPorCategoria", caida ? Estado.FALLO : Estado.PASO,
                i >= 14 ? 780 + i % 3 * 20 : 210 + i % 3 * 10, "Connection refused: localhost:5432"));
        return casos;
    }

    private static CasoPrueba caso(String clase, String nombre, Estado estado, long milis, String error) {
        return new CasoPrueba("co.tienda." + clase, nombre, estado, milis, estado == Estado.PASO ? null : error);
    }
}
