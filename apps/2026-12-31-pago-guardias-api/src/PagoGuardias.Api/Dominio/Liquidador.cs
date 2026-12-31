using System.Globalization;

namespace PagoGuardias.Api.Dominio;

/// <summary>
/// Reparte el tiempo de cada persona en tramos donde nada cambia (día, franja, vigencia y jornada) y paga cada uno:
/// lo atendido fuera de la jornada como hora extra y el resto de la guardia como disponibilidad.
/// </summary>
public class Liquidador(Normas normas)
{
    private const int MaximoHorasDia = 2;
    private const int MaximoHorasSemana = 12;
    private static readonly CultureInfo Espanol = new("es-CO");

    private sealed record Tramo(DateOnly Fecha, TipoDia Dia, bool Nocturno, bool EnJornada, decimal Horas, Vigencia Vigencia);

    public Liquidacion Liquidar(Solicitud solicitud)
    {
        var datos = Validador.Validar(solicitud, normas);
        var calendario = LectorCalendario.Leer(datos.Calendario, normas.PrimerDia);
        var periodo = new Intervalo(
            datos.Desde?.ToDateTime(TimeOnly.MinValue) ?? DateTime.MinValue,
            datos.Hasta?.AddDays(1).ToDateTime(TimeOnly.MinValue) ?? DateTime.MaxValue);

        // El nombre que se muestra es el de quien envía los salarios; si no, el del calendario.
        var nombres = datos.Salarios.Keys.Concat(calendario.Personas).Distinct(Nombres.Comparador);
        var pagos = nombres
            .Select(nombre => LiquidarPersona(nombre, calendario, datos, periodo))
            .Where(p => p is not null).Select(p => p!)
            .OrderBy(p => p.Persona, StringComparer.Create(Espanol, true))
            .ToList();
        return new(datos.Desde, datos.Hasta, pagos, pagos.Sum(p => p.Total), calendario.Ignorados);
    }

    private PagoPersona? LiquidarPersona(string nombre, Calendario calendario, DatosValidos datos, Intervalo periodo)
    {
        var suyas = calendario.Guardias
            .Where(g => Nombres.Comparador.Equals(g.Persona, nombre))
            .Select(g => new Intervalo(g.Inicio, g.Fin).Cruce(periodo)).Where(g => !g.Vacio).ToList();
        var atendido = Intervalo.Unir(datos.Atenciones
            .Where(a => Nombres.Comparador.Equals(a.Persona, nombre)).Select(a => a.Tiempo.Cruce(periodo)));
        if (suyas.Count == 0 && atendido.Count == 0) return null;

        var guardias = Intervalo.Unir(suyas);
        var avisos = new List<string>();
        if (guardias.Sum(g => g.Duracion.Ticks) < suyas.Sum(g => g.Duracion.Ticks))
            avisos.Add("Tiene guardias que se cruzan: las horas repetidas se pagan una sola vez.");
        if (Intervalo.Restar(atendido, guardias).Any())
            avisos.Add("Hay tiempo atendido fuera de sus guardias: se pagó como hora extra, revisa que sea correcto.");

        var disponible = Intervalo.Restar(guardias, atendido).SelectMany(i => Partir(i, datos.Jornada)).Where(t => !t.EnJornada).ToList();
        var trabajado = atendido.SelectMany(i => Partir(i, datos.Jornada)).ToList();
        var extras = trabajado.Where(t => !t.EnJornada).ToList();
        var enJornada = trabajado.Where(t => t.EnJornada).Sum(t => t.Horas);
        if (enJornada > 0) avisos.Add($"{Horas(enJornada)} atendidas en la jornada ordinaria: ya están en el salario.");
        avisos.AddRange(ExcesosDeExtras(extras));

        var lineasDisponibilidad = disponible
            .GroupBy(t => t.Dia).OrderBy(g => g.Key)
            .Select(g =>
            {
                var horas = g.Sum(t => t.Horas);
                return new LineaDisponibilidad(g.Key, Redondear(horas, 2), datos.Tarifas[g.Key], Redondear(horas * datos.Tarifas[g.Key]));
            }).ToList();
        var lineasExtra = extras
            .GroupBy(t => (t.Dia == TipoDia.DomingoFestivo, t.Nocturno, Factor: Factor(t), t.Vigencia.HorasMes))
            .Select(g =>
            {
                var (festivo, nocturno, factor, horasMes) = g.Key;
                var horas = g.Sum(t => t.Horas);
                var horaOrdinaria = datos.Salarios[nombre] / horasMes;
                return new LineaExtra(
                    $"Hora extra {(nocturno ? "nocturna" : "diurna")}{(festivo ? " en domingo o festivo" : "")}",
                    Redondear(horas, 2), Redondear(horaOrdinaria, 2), factor, Redondear(horas * horaOrdinaria * factor));
            })
            .OrderBy(l => l.Factor).ThenByDescending(l => l.HoraOrdinaria).ToList();

        var totalDisponibilidad = lineasDisponibilidad.Sum(l => l.Valor);
        var totalExtras = lineasExtra.Sum(l => l.Valor);
        return new(nombre, suyas.Count, Redondear(disponible.Sum(t => t.Horas), 2), Redondear(extras.Sum(t => t.Horas), 2),
            lineasDisponibilidad, lineasExtra, totalDisponibilidad, totalExtras, totalDisponibilidad + totalExtras, avisos);
    }

    private decimal Factor(Tramo t) =>
        1 + (t.Nocturno ? normas.ExtraNocturna : normas.ExtraDiurna)
          + (t.Dia == TipoDia.DomingoFestivo ? t.Vigencia.Dominical : 0);

    private IEnumerable<Tramo> Partir(Intervalo intervalo, JornadaValida jornada)
    {
        var t = intervalo.Inicio;
        while (t < intervalo.Fin)
        {
            var fecha = DateOnly.FromDateTime(t);
            var hora = TimeOnly.FromDateTime(t);
            var vigencia = normas.En(fecha);
            var dia = TipoDe(fecha);
            var laboral = dia == TipoDia.Habil || (dia == TipoDia.Sabado && jornada.IncluyeSabado);

            // Próximo instante del día en que algo cambia. Si no queda ninguno, la medianoche.
            TimeOnly[] cortes = [normas.FinNocturno, vigencia.InicioNocturno, jornada.Inicio, jornada.Fin];
            var siguientes = cortes.Where(c => c > hora).ToList();
            var corte = siguientes.Count > 0 ? fecha.ToDateTime(siguientes.Min()) : fecha.AddDays(1).ToDateTime(TimeOnly.MinValue);
            var fin = corte < intervalo.Fin ? corte : intervalo.Fin;

            yield return new(fecha, dia,
                Nocturno: hora < normas.FinNocturno || hora >= vigencia.InicioNocturno,
                EnJornada: laboral && hora >= jornada.Inicio && hora < jornada.Fin,
                Horas: (fin - t).Ticks / (decimal)TimeSpan.TicksPerHour, vigencia);
            t = fin;
        }
    }

    private static TipoDia TipoDe(DateOnly fecha) =>
        fecha.DayOfWeek == DayOfWeek.Sunday || Festivos.Es(fecha) ? TipoDia.DomingoFestivo
        : fecha.DayOfWeek == DayOfWeek.Saturday ? TipoDia.Sabado : TipoDia.Habil;

    private static IEnumerable<string> ExcesosDeExtras(List<Tramo> extras)
    {
        foreach (var dia in extras.GroupBy(t => t.Fecha).Where(g => g.Sum(t => t.Horas) > MaximoHorasDia))
            yield return $"{dia.Key:yyyy-MM-dd}: {Horas(dia.Sum(t => t.Horas))} extra. El máximo legal es {MaximoHorasDia} al día.";
        foreach (var semana in extras.GroupBy(t => Lunes(t.Fecha)).Where(g => g.Sum(t => t.Horas) > MaximoHorasSemana))
            yield return $"Semana del {semana.Key:yyyy-MM-dd}: {Horas(semana.Sum(t => t.Horas))} extra. El máximo legal es {MaximoHorasSemana} a la semana.";
    }

    private static DateOnly Lunes(DateOnly fecha) => fecha.AddDays(-(((int)fecha.DayOfWeek + 6) % 7));
    private static string Horas(decimal horas) => $"{horas.ToString("0.##", Espanol)} h";
    private static decimal Redondear(decimal valor, int decimales = 0) => Math.Round(valor, decimales, MidpointRounding.AwayFromZero);
}
