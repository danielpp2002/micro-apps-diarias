package co.danielpena.parqueadero.servicio;

import co.danielpena.parqueadero.dominio.Cupo;
import co.danielpena.parqueadero.dominio.Solicitud;
import co.danielpena.parqueadero.dominio.TipoVehiculo;
import co.danielpena.parqueadero.dominio.Vehiculo;
import co.danielpena.parqueadero.repositorio.CupoRepository;
import co.danielpena.parqueadero.repositorio.SolicitudRepository;
import co.danielpena.parqueadero.repositorio.VehiculoRepository;
import co.danielpena.parqueadero.runt.ConsultaRuntException;
import co.danielpena.parqueadero.runt.DatosRunt;
import co.danielpena.parqueadero.runt.LectorTextoRunt;
import co.danielpena.parqueadero.runt.ProveedorRunt;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

@Service
public class ParqueaderoService {

    private static final int DIAS_AVISO_VENCIMIENTO = 30;

    private final VehiculoRepository vehiculos;
    private final SolicitudRepository solicitudes;
    private final CupoRepository cupos;
    private final CalculadoraPrioridad calculadora;
    private final AsignadorCupos asignador;
    private final Clock clock;
    private final ProveedorRunt runt;
    private final int diasCache;
    private final AtomicReference<ResultadoAsignacion> ultimaAsignacion = new AtomicReference<>();

    public ParqueaderoService(VehiculoRepository vehiculos, SolicitudRepository solicitudes, CupoRepository cupos,
                              ReglasPrioridad reglas, Clock clock, ProveedorRunt runt,
                              @Value("${runt.dias-cache:30}") int diasCache) {
        this.runt = runt;
        this.diasCache = diasCache;
        this.vehiculos = vehiculos;
        this.solicitudes = solicitudes;
        this.cupos = cupos;
        this.calculadora = new CalculadoraPrioridad(reglas);
        this.asignador = new AsignadorCupos(calculadora);
        this.clock = clock;
    }

    // ---------- Vehículos ----------

    @Transactional
    public Vehiculo guardarVehiculo(Vehiculo datos) {
        if (!datos.isAutorizaTratamientoDatos()
                && (notBlank(datos.getPropietarioNombre()) || notBlank(datos.getPropietarioDocumento()))) {
            throw new DatoInvalidoException(
                    "Para guardar datos del propietario se necesita su autorización de tratamiento de datos (Ley 1581 de 2012)");
        }
        return vehiculos.save(datos);
    }

    public Optional<Vehiculo> buscarVehiculo(String placa) {
        return vehiculos.findById(Placas.normalizar(placa));
    }

    public List<Vehiculo> listarVehiculos() {
        return vehiculos.findAll();
    }

    /** Alertas sobre documentos vencidos o por vencer. */
    public List<String> alertas(Vehiculo v) {
        LocalDate hoy = LocalDate.now(clock);
        List<String> alertas = new ArrayList<>();
        if (!v.isAutorizaTratamientoDatos()) {
            alertas.add("Falta la autorización de tratamiento de datos del propietario");
        }
        alertaFecha(alertas, "SOAT", v.getSoatVence(), hoy, true);
        alertaFecha(alertas, "Revisión técnico-mecánica", v.getTecnomecanicaVence(), hoy, false);
        if (v.getVerificadoEnRunt() == null) {
            alertas.add("Datos sin verificar en el RUNT");
        }
        return alertas;
    }

    private static void alertaFecha(List<String> alertas, String nombre, LocalDate vence, LocalDate hoy, boolean obligatoria) {
        if (vence == null) {
            if (obligatoria) {
                alertas.add(nombre + " sin fecha registrada");
            }
        } else if (vence.isBefore(hoy)) {
            alertas.add(nombre + " vencido desde " + vence);
        } else if (!vence.isAfter(hoy.plusDays(DIAS_AVISO_VENCIMIENTO))) {
            alertas.add(nombre + " vence pronto: " + vence);
        }
    }

    public List<Vehiculo> pendientesDeVerificar() {
        return vehiculos.findAll().stream().filter(v -> v.getVerificadoEnRunt() == null).toList();
    }

    /** El encargado confirma que los datos coinciden con la consulta del RUNT. */
    @Transactional
    public Vehiculo marcarVerificado(String placa) {
        Vehiculo v = buscarVehiculo(placa).orElseThrow(() -> new NoEncontradoException("No existe el vehículo " + placa));
        v.setVerificadoEnRunt(LocalDate.now(clock));
        return vehiculos.save(v);
    }

    // ---------- RUNT ----------

    public boolean consultaAutomatica() {
        return runt.habilitado();
    }

    /**
     * Consulta automática (solo si hay proveedor configurado). Si el vehículo ya se verificó hace poco con el
     * mismo documento, no se vuelve a consultar para no gastar créditos.
     */
    @Transactional
    public Vehiculo consultarRunt(String placa, String tipoDocumento, String documento) {
        String p = Placas.normalizar(placa);
        Vehiculo v = vehiculos.findById(p).orElseGet(() -> new Vehiculo(p, Placas.tipo(p)));
        LocalDate hoy = LocalDate.now(clock);
        boolean reciente = v.getVerificadoEnRunt() != null
                && !v.getVerificadoEnRunt().isBefore(hoy.minusDays(diasCache))
                && documento.equals(v.getPropietarioDocumento());
        if (reciente) {
            return v;
        }
        DatosRunt d = runt.consultar(p, tipoDocumento == null ? "CC" : tipoDocumento, documento);
        aplicar(v, d);
        v.setPropietarioDocumento(documento);
        v.setVerificadoEnRunt(hoy);
        v.setAutorizaTratamientoDatos(true);
        return vehiculos.save(v);
    }

    /** Lee el texto copiado de la consulta ciudadana del RUNT y revisa que sea de la placa correcta. */
    public LectorTextoRunt.Lectura leerTextoRunt(String placa, String texto) {
        String p = Placas.normalizar(placa);
        LectorTextoRunt.Lectura lectura = LectorTextoRunt.leer(texto);
        if (lectura.placaEncontrada() != null && !lectura.placaEncontrada().equals(p)) {
            throw new ConsultaRuntException("El texto pegado es de la placa " + lectura.placaEncontrada() + ", no de " + p, true);
        }
        return lectura;
    }

    private static void aplicar(Vehiculo v, DatosRunt d) {
        if (d.marca() != null) v.setMarca(d.marca());
        if (d.linea() != null) v.setLinea(d.linea());
        if (d.modelo() != null) v.setModelo(d.modelo());
        if (d.color() != null) v.setColor(d.color());
        if (d.servicio() != null) v.setServicio(d.servicio());
        v.setSoatVence(d.soatVence());
        v.setTecnomecanicaVence(d.tecnomecanicaVence());
    }

    /**
     * Solicitud hecha por la propia persona. Si el vehículo ya estaba verificado se conservan sus datos;
     * si no, se guardan las fechas que declaró y queda pendiente de verificación.
     */
    @Transactional
    public Solicitud autoservicio(Solicitud solicitud, String cedula, boolean autoriza,
                                  LocalDate soatVence, LocalDate tecnomecanicaVence) {
        return autoservicio(solicitud, cedula, "CC", autoriza, soatVence, tecnomecanicaVence, null);
    }

    /**
     * Con proveedor automático, los datos vienen del RUNT y la solicitud queda verificada.
     * Sin proveedor, se usan las fechas declaradas o el texto pegado del RUNT y queda pendiente de verificar.
     */
    @Transactional
    public Solicitud autoservicio(Solicitud solicitud, String cedula, String tipoDocumento, boolean autoriza,
                                  LocalDate soatVence, LocalDate tecnomecanicaVence, String textoRunt) {
        if (!autoriza) {
            throw new DatoInvalidoException("Debes autorizar el tratamiento de tus datos para pedir el cupo");
        }
        String placa = solicitud.getPlaca();
        boolean yaPidio = solicitudes.findAll().stream()
                .anyMatch(s -> s.getPlaca().equals(placa) && s.getSolicitanteDocumento().equals(cedula));
        if (yaPidio) {
            throw new DatoInvalidoException("Ya hay una solicitud para la placa " + placa + " con esa cédula");
        }
        if (runt.habilitado()) {
            consultarRunt(placa, tipoDocumento, cedula);
            Vehiculo v = vehiculos.findById(placa).orElseThrow();
            if (v.getPropietarioNombre() == null) {
                v.setPropietarioNombre(solicitud.getSolicitanteNombre());
                vehiculos.save(v);
            }
            return solicitudes.save(solicitud);
        }
        Vehiculo v = vehiculos.findById(placa).orElseGet(() -> new Vehiculo(placa, Placas.tipo(placa)));
        if (v.getVerificadoEnRunt() == null && textoRunt != null && !textoRunt.isBlank()) {
            DatosRunt d = leerTextoRunt(placa, textoRunt).datos();
            aplicar(v, d);
            soatVence = d.soatVence() != null ? d.soatVence() : soatVence;
            tecnomecanicaVence = d.tecnomecanicaVence() != null ? d.tecnomecanicaVence() : tecnomecanicaVence;
        }
        if (v.getVerificadoEnRunt() == null) {
            if (soatVence == null) {
                throw new DatoInvalidoException("Escribe la fecha de vencimiento del SOAT que aparece en el RUNT");
            }
            v.setSoatVence(soatVence);
            v.setTecnomecanicaVence(tecnomecanicaVence);
            if (v.getPropietarioDocumento() == null) {
                v.setPropietarioDocumento(cedula);
                v.setPropietarioNombre(solicitud.getSolicitanteNombre());
            }
        }
        v.setAutorizaTratamientoDatos(true);
        vehiculos.save(v);
        return solicitudes.save(solicitud);
    }

    // ---------- Solicitudes ----------

    @Transactional
    public Solicitud crearSolicitud(Solicitud s) {
        return solicitudes.save(s);
    }

    public List<Solicitud> listarSolicitudes() {
        return solicitudes.findAll();
    }

    @Transactional
    public void eliminarSolicitud(Long id) {
        if (!solicitudes.existsById(id)) {
            throw new NoEncontradoException("No existe la solicitud " + id);
        }
        solicitudes.deleteById(id);
    }

    public Puntaje puntaje(Solicitud s) {
        return calculadora.calcular(s);
    }

    public LocalDateTime ahora() {
        return LocalDateTime.now(clock);
    }

    // ---------- Cupos ----------

    @Transactional
    public Cupo crearCupo(String codigo, TipoVehiculo tipo, boolean preferencial) {
        String limpio = codigo.trim().toUpperCase();
        if (cupos.existsById(limpio)) {
            throw new DatoInvalidoException("Ya existe el cupo " + limpio);
        }
        if (preferencial && tipo == TipoVehiculo.MOTO) {
            throw new DatoInvalidoException("Los cupos preferenciales son para carro");
        }
        return cupos.save(new Cupo(limpio, tipo, preferencial));
    }

    /** Crea cupos numerados: P-01.. (preferenciales), C-01.. (carros), M-01.. (motos), continuando la numeración. */
    @Transactional
    public List<Cupo> crearLote(int carros, int motos, int preferencialesCarro) {
        List<Cupo> nuevos = new ArrayList<>();
        nuevos.addAll(numerar("P", preferencialesCarro, TipoVehiculo.CARRO, true));
        nuevos.addAll(numerar("C", carros, TipoVehiculo.CARRO, false));
        nuevos.addAll(numerar("M", motos, TipoVehiculo.MOTO, false));
        return cupos.saveAll(nuevos);
    }

    private List<Cupo> numerar(String prefijo, int cantidad, TipoVehiculo tipo, boolean preferencial) {
        List<Cupo> lista = new ArrayList<>();
        int n = 1;
        while (lista.size() < cantidad) {
            String codigo = String.format("%s-%02d", prefijo, n++);
            if (!cupos.existsById(codigo)) {
                lista.add(new Cupo(codigo, tipo, preferencial));
            }
        }
        return lista;
    }

    public List<Cupo> listarCupos() {
        return cupos.findAll().stream().sorted((a, b) -> a.getCodigo().compareTo(b.getCodigo())).toList();
    }

    @Transactional
    public void eliminarCupo(String codigo) {
        if (!cupos.existsById(codigo)) {
            throw new NoEncontradoException("No existe el cupo " + codigo);
        }
        cupos.deleteById(codigo);
    }

    // ---------- Asignación ----------

    @Transactional(readOnly = true)
    public ResultadoAsignacion asignar() {
        ResultadoAsignacion r = asignador.asignar(
                solicitudes.findAll(),
                placa -> vehiculos.findById(placa).orElse(null),
                cupos.findAll(),
                LocalDate.now(clock),
                LocalDateTime.now(clock));
        ultimaAsignacion.set(r);
        return r;
    }

    public Optional<ResultadoAsignacion> ultimaAsignacion() {
        return Optional.ofNullable(ultimaAsignacion.get());
    }

    private static boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }
}
