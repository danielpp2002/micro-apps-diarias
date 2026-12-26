package co.danielpena.parqueadero.servicio;

import co.danielpena.parqueadero.dominio.Cupo;
import co.danielpena.parqueadero.dominio.Solicitud;
import co.danielpena.parqueadero.dominio.TipoVehiculo;
import co.danielpena.parqueadero.dominio.Vehiculo;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class AsignadorCuposTest {

    private static final LocalDate HOY = LocalDate.of(2026, 12, 13);
    private static final LocalDateTime AHORA = HOY.atTime(9, 0);

    private final AsignadorCupos asignador = new AsignadorCupos(new CalculadoraPrioridad(ReglasPrioridad.porDefecto()));
    private final Map<String, Vehiculo> vehiculos = new HashMap<>();
    private final List<Solicitud> solicitudes = new ArrayList<>();
    private long secuencia;

    @BeforeEach
    void limpiar() {
        vehiculos.clear();
        solicitudes.clear();
        secuencia = 0;
    }

    private Vehiculo vehiculo(String placa) {
        Vehiculo v = new Vehiculo(placa, Placas.tipo(placa));
        v.setAutorizaTratamientoDatos(true);
        v.setSoatVence(HOY.plusMonths(6));
        v.setTecnomecanicaVence(HOY.plusMonths(6));
        v.setVerificadoEnRunt(HOY.minusDays(1));
        vehiculos.put(placa, v);
        return v;
    }

    private Solicitud solicitud(String placa, int minutosDespues) {
        Solicitud s = new Solicitud(placa, "Persona " + placa, "1" + placa.hashCode(), AHORA.minusDays(1).plusMinutes(minutosDespues));
        s.setId(++secuencia);
        solicitudes.add(s);
        return s;
    }

    private ResultadoAsignacion asignar(Cupo... cupos) {
        return asignador.asignar(solicitudes, vehiculos::get, List.of(cupos), HOY, AHORA);
    }

    private static Cupo carro(String codigo) {
        return new Cupo(codigo, TipoVehiculo.CARRO, false);
    }

    @Test
    void mayorPuntajeGanaElCupo() {
        vehiculo("AAA111");
        vehiculo("BBB222");
        solicitud("AAA111", 0);
        solicitud("BBB222", 5).setJornadaCompleta(true);

        ResultadoAsignacion r = asignar(carro("C-01"));

        assertThat(r.asignados()).extracting(ResultadoAsignacion.Asignado::placa).containsExactly("BBB222");
        assertThat(r.listaEspera()).extracting(ResultadoAsignacion.EnEspera::placa).containsExactly("AAA111");
        assertThat(r.listaEspera().get(0).posicion()).isEqualTo(1);
    }

    @Test
    void empateLoGanaQuienPidioPrimero() {
        vehiculo("AAA111");
        vehiculo("BBB222");
        solicitud("BBB222", 10).setJornadaCompleta(true);
        solicitud("AAA111", 1).setJornadaCompleta(true);

        ResultadoAsignacion r = asignar(carro("C-01"));

        assertThat(r.asignados().get(0).placa()).isEqualTo("AAA111");
    }

    @Test
    void preferencialSoloParaDiscapacidad() {
        vehiculo("AAA111");
        vehiculo("BBB222");
        solicitud("AAA111", 0).setJornadaCompleta(true);
        solicitud("BBB222", 1).setDiscapacidad(true);

        ResultadoAsignacion r = asignar(new Cupo("P-01", TipoVehiculo.CARRO, true), carro("C-01"));

        assertThat(r.asignados()).extracting(ResultadoAsignacion.Asignado::cupo, ResultadoAsignacion.Asignado::placa)
                .containsExactly(org.assertj.core.groups.Tuple.tuple("C-01", "AAA111"),
                        org.assertj.core.groups.Tuple.tuple("P-01", "BBB222"));
    }

    @Test
    void preferencialSinPersonasConDiscapacidadQuedaLibre() {
        vehiculo("AAA111");
        vehiculo("BBB222");
        solicitud("AAA111", 0);
        solicitud("BBB222", 1);

        ResultadoAsignacion r = asignar(new Cupo("P-01", TipoVehiculo.CARRO, true), carro("C-01"));

        assertThat(r.asignados()).hasSize(1);
        assertThat(r.listaEspera()).hasSize(1);
        assertThat(r.cuposLibres()).containsExactly("P-01");
    }

    @Test
    void discapacidadUsaCupoNormalSiNoHayPreferencial() {
        vehiculo("AAA111");
        solicitud("AAA111", 0).setDiscapacidad(true);

        ResultadoAsignacion r = asignar(carro("C-01"));

        assertThat(r.asignados()).extracting(ResultadoAsignacion.Asignado::cupo).containsExactly("C-01");
    }

    @Test
    void motosSoloEnCuposDeMoto() {
        vehiculo("ABC12D");
        vehiculo("AAA111");
        solicitud("ABC12D", 0).setJornadaCompleta(true);
        solicitud("AAA111", 1);

        ResultadoAsignacion r = asignar(carro("C-01"));

        assertThat(r.asignados()).extracting(ResultadoAsignacion.Asignado::placa).containsExactly("AAA111");
        assertThat(r.listaEspera()).extracting(ResultadoAsignacion.EnEspera::placa).containsExactly("ABC12D");
    }

    @Test
    void descartaVehiculosNoRegistradosOSinDocumentosAlDia() {
        solicitud("ZZZ999", 0);
        vehiculo("AAA111").setSoatVence(HOY.minusDays(1));
        solicitud("AAA111", 1);
        vehiculo("BBB222").setTecnomecanicaVence(HOY.minusDays(3));
        solicitud("BBB222", 2);
        vehiculo("CCC333").setAutorizaTratamientoDatos(false);
        solicitud("CCC333", 3);
        vehiculo("DDD444").setVerificadoEnRunt(null);
        solicitud("DDD444", 4);

        ResultadoAsignacion r = asignar(carro("C-01"));

        assertThat(r.asignados()).isEmpty();
        assertThat(r.noElegibles()).extracting(ResultadoAsignacion.NoElegible::razon).containsExactly(
                "Vehículo no registrado",
                "SOAT vencido desde 2026-12-12",
                "Revisión técnico-mecánica vencida desde 2026-12-10",
                "Falta la autorización de tratamiento de datos",
                "Pendiente de verificar en el RUNT");
    }

    @Test
    void soatQueVenceHoyTodaviaEsValidoYTecnomecanicaPuedeEstarExenta() {
        Vehiculo v = vehiculo("AAA111");
        v.setSoatVence(HOY);
        v.setTecnomecanicaVence(null);
        solicitud("AAA111", 0);

        assertThat(asignar(carro("C-01")).asignados()).hasSize(1);
    }

    @Test
    void placaRepetidaSeQuedaConLaDeMasPrioridad() {
        vehiculo("AAA111");
        solicitud("AAA111", 0);
        solicitud("AAA111", 5).setJornadaCompleta(true);

        ResultadoAsignacion r = asignar(carro("C-01"), carro("C-02"));

        assertThat(r.asignados()).hasSize(1);
        assertThat(r.asignados().get(0).puntaje()).isEqualTo(40);
        assertThat(r.noElegibles()).extracting(ResultadoAsignacion.NoElegible::razon)
                .containsExactly("Placa repetida: se tomó la solicitud con más prioridad");
        assertThat(r.cuposLibres()).containsExactly("C-02");
    }

    @Test
    void sinCuposTodosVanALaListaDeEsperaEnOrden() {
        vehiculo("AAA111");
        vehiculo("BBB222");
        vehiculo("CCC333");
        solicitud("AAA111", 0);
        solicitud("BBB222", 1).setMovilidadReducida(true);
        solicitud("CCC333", 2).setJornadaCompleta(true);

        ResultadoAsignacion r = asignar();

        assertThat(r.listaEspera()).extracting(ResultadoAsignacion.EnEspera::placa)
                .containsExactly("BBB222", "CCC333", "AAA111");
    }
}
