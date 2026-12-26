package co.danielpena.parqueadero.api;

import co.danielpena.parqueadero.api.Dtos.ConsultaPlacaResponse;
import co.danielpena.parqueadero.api.Dtos.CupoRequest;
import co.danielpena.parqueadero.api.Dtos.LoteCuposRequest;
import co.danielpena.parqueadero.api.Dtos.SolicitudRequest;
import co.danielpena.parqueadero.api.Dtos.SolicitudResponse;
import co.danielpena.parqueadero.api.Dtos.VehiculoRequest;
import co.danielpena.parqueadero.dominio.Cupo;
import co.danielpena.parqueadero.dominio.Solicitud;
import co.danielpena.parqueadero.dominio.TipoVehiculo;
import co.danielpena.parqueadero.dominio.Vehiculo;
import co.danielpena.parqueadero.servicio.ConsultasOficiales;
import co.danielpena.parqueadero.servicio.NoEncontradoException;
import co.danielpena.parqueadero.servicio.ParqueaderoService;
import co.danielpena.parqueadero.servicio.Placas;
import co.danielpena.parqueadero.servicio.Puntaje;
import co.danielpena.parqueadero.servicio.ResultadoAsignacion;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.Comparator;
import java.util.List;

@RestController
@RequestMapping("/api")
public class ParqueaderoController {

    private final ParqueaderoService servicio;
    private final ConsultasOficiales consultas;
    private final co.danielpena.parqueadero.servicio.ReglasPrioridad reglas;

    public ParqueaderoController(ParqueaderoService servicio, ConsultasOficiales consultas,
                                 co.danielpena.parqueadero.servicio.ReglasPrioridad reglas) {
        this.servicio = servicio;
        this.consultas = consultas;
        this.reglas = reglas;
    }

    // ---------- Vehículos ----------

    @GetMapping("/vehiculos")
    public List<Vehiculo> vehiculos() {
        return servicio.listarVehiculos();
    }

    /** Consulta por placa: datos registrados, alertas y enlaces a las consultas oficiales gratuitas. */
    @GetMapping("/vehiculos/{placa}")
    public ConsultaPlacaResponse consultar(@PathVariable String placa) {
        String normalizada = Placas.normalizar(placa);
        TipoVehiculo tipo = Placas.tipo(normalizada);
        return servicio.buscarVehiculo(normalizada)
                .map(v -> new ConsultaPlacaResponse(normalizada, tipo, true, v, servicio.alertas(v),
                        consultas.runt(), consultas.simit()))
                .orElseGet(() -> new ConsultaPlacaResponse(normalizada, tipo, false, null,
                        List.of("Vehículo no registrado. Verifícalo en el RUNT con el documento del propietario y regístralo."),
                        consultas.runt(), consultas.simit()));
    }

    @PutMapping("/vehiculos/{placa}")
    public Vehiculo guardar(@PathVariable String placa, @Valid @RequestBody VehiculoRequest r) {
        String normalizada = Placas.normalizar(placa);
        Vehiculo v = servicio.buscarVehiculo(normalizada).orElseGet(() -> new Vehiculo(normalizada, Placas.tipo(normalizada)));
        v.setMarca(r.marca());
        v.setLinea(r.linea());
        v.setModelo(r.modelo());
        v.setColor(r.color());
        v.setServicio(r.servicio());
        v.setPropietarioNombre(r.propietarioNombre());
        v.setPropietarioDocumento(r.propietarioDocumento());
        v.setSoatVence(r.soatVence());
        v.setTecnomecanicaVence(r.tecnomecanicaVence());
        v.setAutorizaTratamientoDatos(r.autorizaTratamientoDatos());
        v.setVerificadoEnRunt(r.verificadoEnRunt());
        return servicio.guardarVehiculo(v);
    }

    @GetMapping("/vehiculos/pendientes")
    public List<ConsultaPlacaResponse> pendientes() {
        return servicio.pendientesDeVerificar().stream()
                .map(v -> new ConsultaPlacaResponse(v.getPlaca(), v.getTipo(), true, v, servicio.alertas(v),
                        consultas.runt(), consultas.simit()))
                .toList();
    }

    @PostMapping("/vehiculos/{placa}/verificar")
    public Vehiculo verificar(@PathVariable String placa) {
        return servicio.marcarVerificado(placa);
    }

    // ---------- Autoservicio (celular) ----------

    @GetMapping("/autoservicio/config")
    public java.util.Map<String, Object> config() {
        return java.util.Map.of("consultaRunt", consultas.runt(), "consultaSimit", consultas.simit(), "reglas", reglas,
                "consultaAutomatica", servicio.consultaAutomatica());
    }

    /** Lee el texto copiado del RUNT y devuelve los datos encontrados, sin guardar nada. */
    @PostMapping("/runt/leer-texto")
    public co.danielpena.parqueadero.runt.LectorTextoRunt.Lectura leerTexto(@Valid @RequestBody Dtos.LeerRuntRequest r) {
        return servicio.leerTextoRunt(r.placa(), r.texto());
    }

    /** Consulta automática por proveedor (solo si hay API key configurada). Guarda y marca verificado. */
    @PostMapping("/vehiculos/{placa}/consulta-runt")
    public ConsultaPlacaResponse consultaRunt(@PathVariable String placa, @Valid @RequestBody Dtos.ConsultaRuntRequest r) {
        if (!r.autorizaTratamientoDatos()) {
            throw new co.danielpena.parqueadero.servicio.DatoInvalidoException(
                    "Se necesita la autorización de tratamiento de datos del propietario");
        }
        Vehiculo v = servicio.consultarRunt(placa, r.tipoDocumento(), r.documento().trim());
        return new ConsultaPlacaResponse(v.getPlaca(), v.getTipo(), true, v, servicio.alertas(v), consultas.runt(), consultas.simit());
    }

    @PostMapping("/autoservicio/solicitudes")
    @ResponseStatus(HttpStatus.CREATED)
    public Dtos.AutoservicioResponse pedirCupo(@Valid @RequestBody Dtos.AutoservicioRequest r) {
        String placa = Placas.normalizar(r.placa());
        Solicitud s = new Solicitud(placa, r.nombre().trim(), r.cedula(), servicio.ahora());
        s.setDiscapacidad(r.discapacidad());
        s.setMovilidadReducida(r.movilidadReducida());
        s.setJornadaCompleta(r.jornadaCompleta());
        s.setOcupantes(r.ocupantes() == null ? 1 : r.ocupantes());
        s.setAntiguedadAnios(r.antiguedadAnios() == null ? 0 : r.antiguedadAnios());
        Solicitud guardada = servicio.autoservicio(s, r.cedula(), r.tipoDocumento() == null ? "CC" : r.tipoDocumento(),
                r.autorizaTratamientoDatos(), r.soatVence(), r.tecnomecanicaVence(), r.textoRunt());
        Vehiculo v = servicio.buscarVehiculo(placa).orElseThrow();
        Puntaje p = servicio.puntaje(guardada);
        String estado = v.getVerificadoEnRunt() == null ? "PENDIENTE_VERIFICACION" : "VERIFICADA";
        return new Dtos.AutoservicioResponse(guardada.getId(), placa, estado, p.total(), p.motivos(), servicio.alertas(v));
    }

    // ---------- Solicitudes ----------

    @GetMapping("/solicitudes")
    public List<SolicitudResponse> solicitudes() {
        return servicio.listarSolicitudes().stream()
                .map(this::respuesta)
                .sorted(Comparator.comparingInt(SolicitudResponse::puntaje).reversed()
                        .thenComparing(SolicitudResponse::fechaSolicitud))
                .toList();
    }

    @PostMapping("/solicitudes")
    @ResponseStatus(HttpStatus.CREATED)
    public SolicitudResponse crearSolicitud(@Valid @RequestBody SolicitudRequest r) {
        Solicitud s = new Solicitud(Placas.normalizar(r.placa()), r.solicitanteNombre().trim(),
                r.solicitanteDocumento().trim(), servicio.ahora());
        s.setDiscapacidad(r.discapacidad());
        s.setMovilidadReducida(r.movilidadReducida());
        s.setJornadaCompleta(r.jornadaCompleta());
        s.setOcupantes(r.ocupantes() == null ? 1 : r.ocupantes());
        s.setAntiguedadAnios(r.antiguedadAnios() == null ? 0 : r.antiguedadAnios());
        return respuesta(servicio.crearSolicitud(s));
    }

    @DeleteMapping("/solicitudes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminarSolicitud(@PathVariable Long id) {
        servicio.eliminarSolicitud(id);
    }

    private SolicitudResponse respuesta(Solicitud s) {
        Puntaje p = servicio.puntaje(s);
        return new SolicitudResponse(s.getId(), s.getPlaca(), s.getSolicitanteNombre(), s.isDiscapacidad(),
                s.isMovilidadReducida(), s.isJornadaCompleta(), s.getOcupantes(), s.getAntiguedadAnios(),
                s.getFechaSolicitud().toString(), p.total(), p.motivos(), s.getSolicitanteDocumento(),
                servicio.buscarVehiculo(s.getPlaca()).map(v -> v.getVerificadoEnRunt() != null).orElse(false));
    }

    // ---------- Cupos ----------

    @GetMapping("/cupos")
    public List<Cupo> cupos() {
        return servicio.listarCupos();
    }

    @PostMapping("/cupos")
    @ResponseStatus(HttpStatus.CREATED)
    public Cupo crearCupo(@Valid @RequestBody CupoRequest r) {
        return servicio.crearCupo(r.codigo(), r.tipo() == null ? TipoVehiculo.CARRO : r.tipo(), r.preferencial());
    }

    @PostMapping("/cupos/lote")
    @ResponseStatus(HttpStatus.CREATED)
    public List<Cupo> crearLote(@Valid @RequestBody LoteCuposRequest r) {
        return servicio.crearLote(r.carros(), r.motos(), r.preferencialesCarro());
    }

    @DeleteMapping("/cupos/{codigo}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminarCupo(@PathVariable String codigo) {
        servicio.eliminarCupo(codigo);
    }

    // ---------- Asignación ----------

    @PostMapping("/asignaciones")
    public ResultadoAsignacion asignar() {
        return servicio.asignar();
    }

    @GetMapping("/asignaciones/ultima")
    public ResultadoAsignacion ultima() {
        return servicio.ultimaAsignacion().orElseThrow(() -> new NoEncontradoException("Aún no se ha hecho ninguna asignación"));
    }
}
