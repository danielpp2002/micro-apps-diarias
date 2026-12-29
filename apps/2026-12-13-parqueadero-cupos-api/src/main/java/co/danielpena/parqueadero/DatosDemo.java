package co.danielpena.parqueadero;

import co.danielpena.parqueadero.dominio.Solicitud;
import co.danielpena.parqueadero.dominio.TipoVehiculo;
import co.danielpena.parqueadero.dominio.Vehiculo;
import co.danielpena.parqueadero.servicio.ParqueaderoService;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.time.LocalDate;

/** Datos ficticios para probar la pantalla. Se desactiva con app.datos-demo=false. */
@Component
@ConditionalOnProperty(name = "app.datos-demo", havingValue = "true")
public class DatosDemo implements CommandLineRunner {

    private final ParqueaderoService servicio;

    public DatosDemo(ParqueaderoService servicio) {
        this.servicio = servicio;
    }

    @Override
    public void run(String... args) {
        if (!servicio.listarCupos().isEmpty()) {
            return;
        }
        LocalDate hoy = LocalDate.now();
        servicio.crearLote(2, 1, 1);

        vehiculo("KLM482", "Mazda", "2", 2021, "Laura Gómez", hoy.plusMonths(5), hoy.plusMonths(8));
        vehiculo("TRS915", "Renault", "Logan", 2016, "Andrés Ruiz", hoy.plusMonths(2), hoy.plusDays(20));
        vehiculo("HJQ307", "Chevrolet", "Onix", 2023, "María Torres", hoy.plusMonths(9), null);
        vehiculo("BXV640", "Kia", "Picanto", 2018, "Jorge Díaz", hoy.minusDays(4), hoy.plusMonths(3));
        vehiculo("PQA219", "Toyota", "Corolla", 2020, "Sofía Herrera", hoy.plusMonths(7), hoy.plusMonths(6));
        vehiculo("NOP33F", "Yamaha", "NMAX", 2022, "Camilo Rojas", hoy.plusMonths(4), hoy.plusMonths(10));

        solicitud("KLM482", "Laura Gómez", "52111222", true, false, true, 1, 3);
        solicitud("TRS915", "Andrés Ruiz", "80222333", false, false, true, 3, 6);
        solicitud("HJQ307", "María Torres", "1010333444", false, true, false, 1, 1);
        solicitud("BXV640", "Jorge Díaz", "79444555", false, false, true, 1, 8);
        solicitud("PQA219", "Sofía Herrera", "1020555666", false, false, false, 1, 0);
        solicitud("NOP33F", "Camilo Rojas", "1030666777", false, false, true, 1, 2);

        // Una solicitud hecha desde el celular, pendiente de que el encargado la verifique en el RUNT
        Solicitud pendiente = new Solicitud("EFG456", "Valentina Castro", "1040777888", servicio.ahora());
        pendiente.setJornadaCompleta(true);
        pendiente.setOcupantes(2);
        servicio.autoservicio(pendiente, "1040777888", true, hoy.plusMonths(3), hoy.plusMonths(11));
    }

    private void vehiculo(String placa, String marca, String linea, int modelo, String propietario,
                          LocalDate soat, LocalDate rtm) {
        Vehiculo v = new Vehiculo(placa, placa.matches(".*\\d$") ? TipoVehiculo.CARRO : TipoVehiculo.MOTO);
        v.setMarca(marca);
        v.setLinea(linea);
        v.setModelo(modelo);
        v.setColor("Gris");
        v.setServicio("Particular");
        v.setPropietarioNombre(propietario);
        v.setAutorizaTratamientoDatos(true);
        v.setSoatVence(soat);
        v.setTecnomecanicaVence(rtm);
        v.setVerificadoEnRunt(LocalDate.now().minusDays(2));
        servicio.guardarVehiculo(v);
    }

    private void solicitud(String placa, String nombre, String doc, boolean discapacidad, boolean movilidad,
                           boolean jornadaCompleta, int ocupantes, int antiguedad) {
        Solicitud s = new Solicitud(placa, nombre, doc, servicio.ahora());
        s.setDiscapacidad(discapacidad);
        s.setMovilidadReducida(movilidad);
        s.setJornadaCompleta(jornadaCompleta);
        s.setOcupantes(ocupantes);
        s.setAntiguedadAnios(antiguedad);
        servicio.crearSolicitud(s);
    }
}
