package co.danielpena.picoplaca.festivos;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.MonthDay;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.stereotype.Component;

/**
 * Calcula los festivos de Colombia de cualquier año, sin depender de un servicio externo.
 *
 * <ul>
 *   <li>Fijos (Ley 51 de 1983): no se mueven.</li>
 *   <li>Trasladables (Ley Emiliani): si no caen en lunes, pasan al lunes siguiente.</li>
 *   <li>Religiosos que dependen del domingo de Pascua (algoritmo de Meeus/Jones/Butcher).</li>
 * </ul>
 */
@Component
public class FestivosColombia {

    public static final int ANIO_MINIMO = 1984;
    public static final int ANIO_MAXIMO = 2200;

    private static final Map<MonthDay, String> FIJOS = Map.of(
            MonthDay.of(1, 1), "Año Nuevo",
            MonthDay.of(5, 1), "Día del Trabajo",
            MonthDay.of(7, 20), "Día de la Independencia",
            MonthDay.of(8, 7), "Batalla de Boyacá",
            MonthDay.of(12, 8), "Inmaculada Concepción",
            MonthDay.of(12, 25), "Navidad");

    private static final Map<MonthDay, String> TRASLADABLES = Map.of(
            MonthDay.of(1, 6), "Reyes Magos",
            MonthDay.of(3, 19), "San José",
            MonthDay.of(6, 29), "San Pedro y San Pablo",
            MonthDay.of(8, 15), "Asunción de la Virgen",
            MonthDay.of(10, 12), "Día de la Raza",
            MonthDay.of(11, 1), "Todos los Santos",
            MonthDay.of(11, 11), "Independencia de Cartagena");

    private final Map<Integer, List<Festivo>> cache = new ConcurrentHashMap<>();

    public List<Festivo> delAnio(int anio) {
        if (anio < ANIO_MINIMO || anio > ANIO_MAXIMO) {
            throw new IllegalArgumentException("El año debe estar entre " + ANIO_MINIMO + " y " + ANIO_MAXIMO);
        }
        return cache.computeIfAbsent(anio, this::calcular);
    }

    public boolean esFestivo(LocalDate fecha) {
        return delAnio(fecha.getYear()).stream().anyMatch(f -> f.fecha().equals(fecha));
    }

    static LocalDate domingoDePascua(int anio) {
        int a = anio % 19;
        int b = anio / 100;
        int c = anio % 100;
        int d = b / 4;
        int e = b % 4;
        int f = (b + 8) / 25;
        int g = (b - f + 1) / 3;
        int h = (19 * a + b - d - g + 15) % 30;
        int i = c / 4;
        int k = c % 4;
        int l = (32 + 2 * e + 2 * i - h - k) % 7;
        int m = (a + 11 * h + 22 * l) / 451;
        int mes = (h + l - 7 * m + 114) / 31;
        int dia = ((h + l - 7 * m + 114) % 31) + 1;
        return LocalDate.of(anio, mes, dia);
    }

    static LocalDate alSiguienteLunes(LocalDate fecha) {
        LocalDate resultado = fecha;
        while (resultado.getDayOfWeek() != DayOfWeek.MONDAY) {
            resultado = resultado.plusDays(1);
        }
        return resultado;
    }

    private List<Festivo> calcular(int anio) {
        List<Festivo> festivos = new ArrayList<>();
        FIJOS.forEach((dia, nombre) -> festivos.add(new Festivo(dia.atYear(anio), nombre)));
        TRASLADABLES.forEach((dia, nombre) ->
                festivos.add(new Festivo(alSiguienteLunes(dia.atYear(anio)), nombre)));

        LocalDate pascua = domingoDePascua(anio);
        festivos.add(new Festivo(pascua.minusDays(3), "Jueves Santo"));
        festivos.add(new Festivo(pascua.minusDays(2), "Viernes Santo"));
        festivos.add(new Festivo(alSiguienteLunes(pascua.plusDays(39)), "Ascensión del Señor"));
        festivos.add(new Festivo(alSiguienteLunes(pascua.plusDays(60)), "Corpus Christi"));
        festivos.add(new Festivo(alSiguienteLunes(pascua.plusDays(68)), "Sagrado Corazón"));

        festivos.sort(Comparator.comparing(Festivo::fecha));
        return List.copyOf(festivos);
    }
}
