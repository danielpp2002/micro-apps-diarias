package co.danielpena.validador.api;

import co.danielpena.validador.service.ResultadoValidacion;
import co.danielpena.validador.service.ValidadorService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/validar")
public class ValidadorController {

    private final ValidadorService service;

    public ValidadorController(ValidadorService service) {
        this.service = service;
    }

    @GetMapping("/nit/{valor}")
    public ResultadoValidacion nit(@PathVariable String valor) {
        return service.validarNit(valor);
    }

    @GetMapping("/cedula/{valor}")
    public ResultadoValidacion cedula(@PathVariable String valor) {
        return service.validarCedula(valor);
    }

    @GetMapping("/placa/{valor}")
    public ResultadoValidacion placa(@PathVariable String valor) {
        return service.validarPlaca(valor);
    }

    @GetMapping("/celular/{valor}")
    public ResultadoValidacion celular(@PathVariable String valor) {
        return service.validarCelular(valor);
    }

    /** Valida varios datos en una sola llamada, útil para formularios de registro. */
    @PostMapping("/lote")
    public ResponseEntity<List<ResultadoValidacion>> lote(@RequestBody Map<String, String> datos) {
        List<ResultadoValidacion> resultados = datos.entrySet().stream()
                .map(e -> switch (e.getKey()) {
                    case "nit" -> service.validarNit(e.getValue());
                    case "cedula" -> service.validarCedula(e.getValue());
                    case "placa" -> service.validarPlaca(e.getValue());
                    case "celular" -> service.validarCelular(e.getValue());
                    default -> ResultadoValidacion.error(e.getKey(), e.getValue(), "Tipo no soportado");
                })
                .toList();
        return ResponseEntity.ok(resultados);
    }
}
