package co.danielpena.picoplaca.web;

import java.time.Clock;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import co.danielpena.picoplaca.festivos.Festivo;
import co.danielpena.picoplaca.festivos.FestivosColombia;
import co.danielpena.picoplaca.motor.DiaRestringido;
import co.danielpena.picoplaca.motor.MotorPicoPlaca;
import co.danielpena.picoplaca.motor.ResultadoConsulta;

@RestController
@RequestMapping("/api")
public class PicoPlacaController {

    private final MotorPicoPlaca motor;
    private final FestivosColombia festivos;
    private final Clock reloj;

    public PicoPlacaController(MotorPicoPlaca motor, FestivosColombia festivos, Clock reloj) {
        this.motor = motor;
        this.festivos = festivos;
        this.reloj = reloj;
    }

    public record CiudadResumen(String id, String nombre, String fuente, List<String> tiposVehiculo) {
    }

    @GetMapping("/ciudades")
    public List<CiudadResumen> ciudades() {
        return motor.ciudades().entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .map(e -> new CiudadResumen(e.getKey(), e.getValue().nombre(), e.getValue().fuente(),
                        e.getValue().reglas().stream().map(r -> r.tipoVehiculo().name()).distinct().toList()))
                .toList();
    }

    /** Si no se envía fechaHora, se usa la hora actual de Colombia. */
    @GetMapping("/pico-placa")
    public ResultadoConsulta consultar(
            @RequestParam String ciudad,
            @RequestParam String placa,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime fechaHora) {
        return motor.consultar(ciudad, placa, fechaHora != null ? fechaHora : LocalDateTime.now(reloj));
    }

    @GetMapping("/pico-placa/calendario")
    public List<DiaRestringido> calendario(
            @RequestParam String ciudad,
            @RequestParam String placa,
            @RequestParam(required = false) @DateTimeFormat(pattern = "yyyy-MM") YearMonth mes) {
        return motor.calendario(ciudad, placa, mes != null ? mes : YearMonth.now(reloj));
    }

    @GetMapping("/festivos/{anio}")
    public List<Festivo> festivos(@PathVariable int anio) {
        return festivos.delAnio(anio);
    }
}
