package co.danielpena.picoplaca.motor;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

import org.springframework.stereotype.Service;

import co.danielpena.picoplaca.config.PicoPlacaProperties;
import co.danielpena.picoplaca.config.PicoPlacaProperties.Ciudad;
import co.danielpena.picoplaca.config.PicoPlacaProperties.Digito;
import co.danielpena.picoplaca.config.PicoPlacaProperties.Esquema;
import co.danielpena.picoplaca.config.PicoPlacaProperties.Franja;
import co.danielpena.picoplaca.config.PicoPlacaProperties.Regla;
import co.danielpena.picoplaca.dominio.Placa;
import co.danielpena.picoplaca.festivos.Festivo;
import co.danielpena.picoplaca.festivos.FestivosColombia;

/**
 * Evalúa si una placa tiene pico y placa en una ciudad, fecha y hora. No conoce ninguna ciudad en particular:
 * todo sale de {@link PicoPlacaProperties}, que se valida al arrancar para fallar pronto si la configuración
 * está mal escrita.
 */
@Service
public class MotorPicoPlaca {

    private static final Locale ES_CO = Locale.forLanguageTag("es-CO");
    private static final int DIAS_BUSQUEDA_PROXIMA = 366;

    private final Map<String, Ciudad> ciudades;
    private final FestivosColombia festivos;

    public MotorPicoPlaca(PicoPlacaProperties propiedades, FestivosColombia festivos) {
        this.ciudades = propiedades.ciudades();
        this.festivos = festivos;
        ciudades.forEach(MotorPicoPlaca::validar);
    }

    public Map<String, Ciudad> ciudades() {
        return ciudades;
    }

    public ResultadoConsulta consultar(String ciudadId, String textoPlaca, LocalDateTime fechaHora) {
        Ciudad ciudad = buscarCiudad(ciudadId);
        Placa placa = Placa.de(textoPlaca);
        LocalDate fecha = fechaHora.toLocalDate();

        List<Regla> reglas = reglasQueAplican(ciudad, placa, fecha);
        List<Franja> franjas = reglas.stream().flatMap(r -> r.franjas().stream()).toList();
        boolean enFranja = franjas.stream().anyMatch(f -> f.contiene(fechaHora.toLocalTime()));
        String festivo = nombreFestivo(fecha).orElse(null);
        int digito = reglas.isEmpty() ? placa.ultimoDigito() : digitoSegun(reglas.get(0).digito(), placa);

        return new ResultadoConsulta(
                ciudad.nombre(),
                placa.valor(),
                placa.tipo(),
                digito,
                fechaHora,
                nombreDia(fecha.getDayOfWeek()),
                festivo,
                !reglas.isEmpty(),
                franjas.stream().map(Franja::toString).toList(),
                !enFranja,
                mensaje(placa, reglas.isEmpty(), enFranja, franjas, festivo),
                proximaRestriccion(ciudad, placa, fecha).orElse(null));
    }

    public List<DiaRestringido> calendario(String ciudadId, String textoPlaca, YearMonth mes) {
        Ciudad ciudad = buscarCiudad(ciudadId);
        Placa placa = Placa.de(textoPlaca);
        List<DiaRestringido> dias = new ArrayList<>();
        for (int dia = 1; dia <= mes.lengthOfMonth(); dia++) {
            LocalDate fecha = mes.atDay(dia);
            List<Regla> reglas = reglasQueAplican(ciudad, placa, fecha);
            if (!reglas.isEmpty()) {
                List<String> franjas = reglas.stream()
                        .flatMap(r -> r.franjas().stream())
                        .map(Franja::toString)
                        .toList();
                dias.add(new DiaRestringido(fecha, nombreDia(fecha.getDayOfWeek()), franjas));
            }
        }
        return dias;
    }

    private Optional<LocalDate> proximaRestriccion(Ciudad ciudad, Placa placa, LocalDate desde) {
        for (int i = 1; i <= DIAS_BUSQUEDA_PROXIMA; i++) {
            LocalDate fecha = desde.plusDays(i);
            if (fecha.getYear() > FestivosColombia.ANIO_MAXIMO) {
                break; // Más allá no se pueden calcular festivos: no hay próxima fecha conocida.
            }
            if (!reglasQueAplican(ciudad, placa, fecha).isEmpty()) {
                return Optional.of(fecha);
            }
        }
        return Optional.empty();
    }

    private List<Regla> reglasQueAplican(Ciudad ciudad, Placa placa, LocalDate fecha) {
        boolean esFestivo = festivos.esFestivo(fecha);
        return ciudad.reglas().stream()
                .filter(r -> r.tipoVehiculo() == placa.tipo())
                .filter(r -> r.diasQueAplica().contains(fecha.getDayOfWeek()))
                .filter(r -> r.aplicaEnFestivos() || !esFestivo)
                .filter(r -> digitosRestringidos(r, fecha).contains(digitoSegun(r.digito(), placa)))
                .toList();
    }

    static List<Integer> digitosRestringidos(Regla regla, LocalDate fecha) {
        if (regla.esquema() == Esquema.PARIDAD_DIA) {
            return fecha.getDayOfMonth() % 2 == 0 ? regla.diasPares() : regla.diasImpares();
        }
        return regla.porDiaSemana().getOrDefault(fecha.getDayOfWeek(), List.of());
    }

    private static int digitoSegun(Digito digito, Placa placa) {
        return digito == Digito.PRIMERO ? placa.primerDigito() : placa.ultimoDigito();
    }

    private Ciudad buscarCiudad(String id) {
        Ciudad ciudad = id == null ? null : ciudades.get(id.trim().toLowerCase(Locale.ROOT));
        if (ciudad == null) {
            throw new CiudadNoEncontradaException(id);
        }
        return ciudad;
    }

    private Optional<String> nombreFestivo(LocalDate fecha) {
        return festivos.delAnio(fecha.getYear()).stream()
                .filter(f -> f.fecha().equals(fecha))
                .map(Festivo::nombre)
                .findFirst();
    }

    private static String mensaje(Placa placa, boolean sinRestriccion, boolean enFranja, List<Franja> franjas,
            String festivo) {
        if (sinRestriccion) {
            return festivo != null
                    ? "Hoy es festivo (" + festivo + "): la placa " + placa.valor() + " puede circular todo el día"
                    : "La placa " + placa.valor() + " no tiene pico y placa este día";
        }
        String horario = String.join(" y ", franjas.stream().map(Franja::toString).toList());
        return enFranja
                ? "La placa " + placa.valor() + " NO puede circular en este momento (restricción " + horario + ")"
                : "La placa " + placa.valor() + " tiene pico y placa hoy (" + horario + "), pero a esta hora puede circular";
    }

    private static String nombreDia(DayOfWeek dia) {
        return dia.getDisplayName(TextStyle.FULL, ES_CO);
    }

    static void validar(String id, Ciudad ciudad) {
        String prefijo = "Configuración de pico y placa inválida en '" + id + "': ";
        if (ciudad.nombre() == null || ciudad.nombre().isBlank()) {
            throw new IllegalStateException(prefijo + "falta el nombre");
        }
        for (Regla regla : ciudad.reglas()) {
            if (regla.tipoVehiculo() == null || regla.esquema() == null) {
                throw new IllegalStateException(prefijo + "cada regla necesita tipoVehiculo y esquema");
            }
            if (regla.franjas().isEmpty()) {
                throw new IllegalStateException(prefijo + "cada regla necesita al menos una franja horaria");
            }
            for (Franja franja : regla.franjas()) {
                if (franja.inicio() == null || franja.fin() == null || !franja.inicio().isBefore(franja.fin())) {
                    throw new IllegalStateException(prefijo + "la franja " + franja + " debe empezar antes de terminar");
                }
            }
            List<Integer> todos = new ArrayList<>(regla.diasPares());
            todos.addAll(regla.diasImpares());
            regla.porDiaSemana().values().forEach(todos::addAll);
            if (todos.stream().anyMatch(d -> d == null || d < 0 || d > 9)) {
                throw new IllegalStateException(prefijo + "los dígitos deben estar entre 0 y 9");
            }
            boolean sinDigitos = regla.esquema() == Esquema.PARIDAD_DIA
                    ? regla.diasPares().isEmpty() && regla.diasImpares().isEmpty()
                    : regla.porDiaSemana().isEmpty();
            if (sinDigitos) {
                throw new IllegalStateException(prefijo + "el esquema " + regla.esquema() + " no tiene dígitos definidos");
            }
        }
    }
}
