namespace PagoGuardias.Api.Dominio;

public record JornadaValida(TimeOnly Inicio, TimeOnly Fin, bool IncluyeSabado);
public record AtencionValida(string Persona, Intervalo Tiempo);
public record DatosValidos(
    string Calendario, DateOnly? Desde, DateOnly? Hasta, IReadOnlyDictionary<TipoDia, decimal> Tarifas,
    JornadaValida Jornada, IReadOnlyDictionary<string, decimal> Salarios, IReadOnlyList<AtencionValida> Atenciones);

public static class Validador
{
    public const int MaximoCaracteres = 1_000_000;
    private const int MaximoAtenciones = 1000;
    private const decimal MaximoTarifa = 10_000_000;
    private const decimal MaximoSalario = 1_000_000_000;

    public static string ValidarCalendario(string? texto)
    {
        Exigir(!string.IsNullOrWhiteSpace(texto), "calendario", "Falta el contenido del archivo .ics.");
        Exigir(texto!.Length <= MaximoCaracteres, "calendario", "El calendario supera el máximo de un millón de caracteres.");
        return texto;
    }

    public static DatosValidos Validar(Solicitud s, Normas normas)
    {
        var calendario = ValidarCalendario(s.Calendario);
        Exigir(s.Desde is null || s.Desde >= normas.PrimerDia, "desde", $"Las reglas están cargadas desde el {normas.PrimerDia:yyyy-MM-dd}.");
        Exigir(s.Hasta is null || s.Hasta.Value.Year <= 2100, "hasta", "La fecha está demasiado lejos.");
        Exigir(s.Desde is null || s.Hasta is null || s.Desde <= s.Hasta, "hasta", "No puede ser anterior a \"desde\".");

        var tarifas = new Dictionary<TipoDia, decimal>
        {
            [TipoDia.Habil] = Tarifa(s.Tarifas?.Habil, "tarifas.habil"),
            [TipoDia.Sabado] = Tarifa(s.Tarifas?.Sabado, "tarifas.sabado"),
            [TipoDia.DomingoFestivo] = Tarifa(s.Tarifas?.DomingoFestivo, "tarifas.domingoFestivo"),
        };
        var jornada = new JornadaValida(
            s.Jornada?.Inicio ?? new(8, 0), s.Jornada?.Fin ?? new(17, 0), s.Jornada?.IncluyeSabado ?? false);
        Exigir(jornada.Inicio < jornada.Fin, "jornada", "La jornada debe terminar después de empezar, el mismo día.");

        var salarios = Salarios(s.Personas ?? []);
        return new(calendario, s.Desde, s.Hasta, tarifas, jornada, salarios, Atenciones(s.Atenciones ?? [], salarios, normas));
    }

    private static decimal Tarifa(decimal? valor, string campo)
    {
        Exigir(valor is >= 0 and <= MaximoTarifa, campo, "Indica cuánto se paga por hora disponible: 0 o más.");
        return valor!.Value;
    }

    private static Dictionary<string, decimal> Salarios(List<Persona?> personas)
    {
        var salarios = new Dictionary<string, decimal>(Nombres.Comparador);
        for (var i = 0; i < personas.Count; i++)
        {
            var campo = $"personas[{i}]";
            Exigir(!string.IsNullOrWhiteSpace(personas[i]?.Nombre), $"{campo}.nombre", "Falta el nombre.");
            var nombre = Nombres.Limpiar(personas[i]!.Nombre!);
            Exigir(personas[i]!.SalarioMensual is > 0 and <= MaximoSalario, $"{campo}.salarioMensual", $"El salario de {nombre} debe ser mayor que cero.");
            Exigir(salarios.TryAdd(nombre, personas[i]!.SalarioMensual!.Value), $"{campo}.nombre", $"{nombre} está más de una vez.");
        }
        return salarios;
    }

    private static List<AtencionValida> Atenciones(List<Atencion?> atenciones, Dictionary<string, decimal> salarios, Normas normas)
    {
        Exigir(atenciones.Count <= MaximoAtenciones, "atenciones", $"Se admiten máximo {MaximoAtenciones} atenciones.");
        var validas = new List<AtencionValida>();
        for (var i = 0; i < atenciones.Count; i++)
        {
            var campo = $"atenciones[{i}]";
            var a = atenciones[i];
            Exigir(!string.IsNullOrWhiteSpace(a?.Persona), $"{campo}.persona", "Falta la persona.");
            var nombre = Nombres.Limpiar(a!.Persona!);
            Exigir(salarios.ContainsKey(nombre), $"{campo}.persona", $"Falta el salario de {nombre}: sin él no se puede calcular la hora extra.");
            Exigir(a.Inicio is { Year: >= 1900 and <= 2100 }, $"{campo}.inicio", "Falta el inicio o no es válido.");
            Exigir(a.Fin is { Year: >= 1900 and <= 2100 }, $"{campo}.fin", "Falta el fin o no es válido.");
            var tiempo = new Intervalo(HoraColombia.De(a.Inicio!.Value), HoraColombia.De(a.Fin!.Value));
            Exigir(!tiempo.Vacio, $"{campo}.fin", "La atención debe terminar después de empezar.");
            Exigir(tiempo.Duracion <= TimeSpan.FromHours(24), $"{campo}.fin", "Una atención no puede durar más de 24 horas.");
            Exigir(DateOnly.FromDateTime(tiempo.Inicio) >= normas.PrimerDia, $"{campo}.inicio", $"Las reglas están cargadas desde el {normas.PrimerDia:yyyy-MM-dd}.");
            Exigir(!validas.Any(v => Nombres.Comparador.Equals(v.Persona, nombre) && !v.Tiempo.Cruce(tiempo).Vacio),
                $"{campo}.inicio", $"Se cruza con otra atención de {nombre}.");
            validas.Add(new(nombre, tiempo));
        }
        return validas;
    }

    private static void Exigir(bool condicion, string campo, string mensaje)
    {
        if (!condicion) throw new SolicitudInvalidaException(campo, mensaje);
    }
}
