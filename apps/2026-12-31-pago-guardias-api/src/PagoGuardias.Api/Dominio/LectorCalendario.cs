using System.Globalization;
using System.Text;
using System.Xml;

namespace PagoGuardias.Api.Dominio;

public record Guardia(string Persona, DateTime Inicio, DateTime Fin);
public record EventoIgnorado(string Titulo, string Motivo);
public record Calendario(IReadOnlyList<Guardia> Guardias, IReadOnlyList<EventoIgnorado> Ignorados)
{
    public IEnumerable<string> Personas =>
        Guardias.Select(g => g.Persona).Distinct(Nombres.Comparador).Order(StringComparer.Create(new CultureInfo("es-CO"), true));
}

public class SolicitudInvalidaException(string campo, string mensaje) : Exception(mensaje)
{
    public string Campo { get; } = campo;
}

public static class Nombres
{
    public static readonly StringComparer Comparador = StringComparer.OrdinalIgnoreCase;
    public static string Limpiar(string nombre) =>
        string.Join(' ', nombre.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries)).Normalize();
}

/// <summary>Lee las guardias de un iCalendar (RFC 5545). Lo que no puede liquidar lo devuelve con el motivo.</summary>
public static class LectorCalendario
{
    public const int MaximoEventos = 2000;
    public const int MaximoDiasPorGuardia = 31;

    private sealed record Propiedad(IReadOnlyDictionary<string, string> Parametros, string Valor);

    private sealed class NoLiquidable(string motivo) : Exception(motivo);

    public static Calendario Leer(string texto, DateOnly primerDia)
    {
        var eventos = LeerEventos(texto);
        if (eventos.Count > MaximoEventos)
            throw new SolicitudInvalidaException("calendario", $"El calendario supera el máximo de {MaximoEventos} eventos.");

        var guardias = new List<Guardia>();
        var ignorados = new List<EventoIgnorado>();
        foreach (var evento in eventos)
        {
            var titulo = evento.TryGetValue("SUMMARY", out var s) ? Nombres.Limpiar(Desescapar(s.Valor)) : "";
            try { guardias.Add(LeerGuardia(evento, titulo, primerDia)); }
            catch (NoLiquidable e) { ignorados.Add(new(titulo.Length > 0 ? titulo : "(sin título)", e.Message)); }
        }
        return new(guardias.OrderBy(g => g.Inicio).ThenBy(g => g.Persona, StringComparer.Ordinal).ToList(), ignorados);
    }

    private static Guardia LeerGuardia(Dictionary<string, Propiedad> evento, string titulo, DateOnly primerDia)
    {
        if (!titulo.StartsWith("guardia", StringComparison.OrdinalIgnoreCase))
            throw new NoLiquidable("El título no empieza por \"Guardia\".");
        // El equipo puede llevar dos puntos; la persona va siempre después del último.
        var corte = titulo.LastIndexOf(':');
        var persona = corte < 0 ? "" : titulo[(corte + 1)..].Trim();
        if (persona.Length == 0) throw new NoLiquidable("El título no dice de quién es: usa \"Guardia: Nombre\".");
        if (evento.TryGetValue("STATUS", out var estado) && estado.Valor.Trim().Equals("CANCELLED", StringComparison.OrdinalIgnoreCase))
            throw new NoLiquidable("Está cancelado.");
        if (evento.ContainsKey("RRULE") || evento.ContainsKey("RDATE"))
            throw new NoLiquidable("Es un evento repetido: exporta cada guardia como un evento propio.");
        if (!evento.TryGetValue("DTSTART", out var dtstart)) throw new NoLiquidable("No tiene fecha de inicio.");

        var inicio = LeerFecha(dtstart, out var diaCompleto);
        DateTime fin;
        if (evento.TryGetValue("DTEND", out var dtend)) fin = LeerFecha(dtend, out _);
        else if (evento.TryGetValue("DURATION", out var duracion)) fin = Sumar(inicio, LeerDuracion(duracion.Valor));
        else if (diaCompleto) fin = Sumar(inicio, TimeSpan.FromDays(1));
        else throw new NoLiquidable("No tiene hora de fin.");

        if (fin <= inicio) throw new NoLiquidable("Termina antes de empezar.");
        if (fin - inicio > TimeSpan.FromDays(MaximoDiasPorGuardia)) throw new NoLiquidable($"Dura más de {MaximoDiasPorGuardia} días.");
        if (DateOnly.FromDateTime(inicio) < primerDia) throw new NoLiquidable($"Es anterior al {primerDia:yyyy-MM-dd}, la primera fecha con reglas cargadas.");
        if (inicio.Year > 2100) throw new NoLiquidable("La fecha está demasiado lejos.");
        return new(persona, inicio, fin);
    }

    private static DateTime LeerFecha(Propiedad propiedad, out bool diaCompleto)
    {
        var valor = propiedad.Valor.Trim();
        var c = CultureInfo.InvariantCulture;
        if (diaCompleto = DateTime.TryParseExact(valor, "yyyyMMdd", c, DateTimeStyles.None, out var fecha)) return fecha;
        var utc = valor.EndsWith('Z');
        if (!DateTime.TryParseExact(utc ? valor[..^1] : valor, "yyyyMMdd'T'HHmmss", c, DateTimeStyles.None, out fecha)
            || fecha.Year is < 1900 or > 9000)
            throw new NoLiquidable($"No se entiende la fecha \"{valor}\".");
        if (utc) return HoraColombia.De(DateTime.SpecifyKind(fecha, DateTimeKind.Utc));
        if (!propiedad.Parametros.TryGetValue("TZID", out var zona)) return fecha;
        try { return HoraColombia.De(TimeZoneInfo.ConvertTimeToUtc(fecha, TimeZoneInfo.FindSystemTimeZoneById(zona))); }
        catch (Exception e) when (e is TimeZoneNotFoundException or InvalidTimeZoneException or ArgumentException)
        {
            throw new NoLiquidable($"No se puede usar la zona horaria \"{zona}\".");
        }
    }

    private static TimeSpan LeerDuracion(string valor)
    {
        try { return XmlConvert.ToTimeSpan(valor.Trim()); }
        catch (Exception e) when (e is FormatException or OverflowException) { throw new NoLiquidable($"No se entiende la duración \"{valor}\"."); }
    }

    private static DateTime Sumar(DateTime inicio, TimeSpan duracion)
    {
        try { return inicio + duracion; }
        catch (ArgumentOutOfRangeException) { throw new NoLiquidable("La fecha está demasiado lejos."); }
    }

    // --- Sintaxis -----------------------------------------------------------------------------------------

    private static List<Dictionary<string, Propiedad>> LeerEventos(string texto)
    {
        var eventos = new List<Dictionary<string, Propiedad>>();
        var abiertos = new Stack<string>();
        var hayCalendario = false;
        foreach (var linea in Desplegar(texto))
        {
            if (Separar(linea) is not var (nombre, propiedad)) continue;
            var valor = propiedad.Valor.Trim().ToUpperInvariant();
            if (nombre == "BEGIN")
            {
                hayCalendario |= valor == "VCALENDAR";
                abiertos.Push(valor);
                if (valor == "VEVENT") eventos.Add([]);
            }
            else if (nombre == "END") abiertos.TryPop(out _);
            // Una alarma dentro del evento tiene su propio DURATION: solo cuentan las propiedades directas.
            else if (abiertos.TryPeek(out var actual) && actual == "VEVENT") eventos[^1].TryAdd(nombre, propiedad);
        }
        if (!hayCalendario) throw new SolicitudInvalidaException("calendario", "El texto no es un calendario .ics.");
        return eventos;
    }

    /// <summary>Une las líneas partidas: la continuación empieza con un espacio o una tabulación.</summary>
    private static IEnumerable<string> Desplegar(string texto)
    {
        StringBuilder? actual = null;
        foreach (var linea in texto.TrimStart('\uFEFF').Split('\n'))
        {
            var limpia = linea.TrimEnd('\r');
            if (actual is not null && limpia.Length > 0 && limpia[0] is ' ' or '\t') actual!.Append(limpia, 1, limpia.Length - 1);
            else
            {
                if (actual is not null) yield return actual.ToString();
                actual = new StringBuilder(limpia);
            }
        }
        if (actual is not null) yield return actual.ToString();
    }

    /// <summary>Separa <c>NOMBRE;PARAM="a:b":valor</c> respetando las comillas.</summary>
    private static (string, Propiedad)? Separar(string linea)
    {
        var partes = new List<string>();
        var comillas = false;
        var desde = 0;
        for (var i = 0; i < linea.Length; i++)
        {
            if (linea[i] == '"') comillas = !comillas;
            if (comillas || linea[i] is not (';' or ':')) continue;
            partes.Add(linea[desde..i]);
            desde = i + 1;
            if (linea[i] == ';') continue;
            var parametros = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            foreach (var par in partes.Skip(1).Select(p => p.Split('=', 2)).Where(p => p.Length == 2))
                parametros[par[0]] = par[1].Trim('"');
            return (partes[0].Trim().ToUpperInvariant(), new(parametros, linea[desde..]));
        }
        return null;
    }

    private static string Desescapar(string texto)
    {
        var salida = new StringBuilder(texto.Length);
        for (var i = 0; i < texto.Length; i++)
        {
            if (texto[i] != '\\' || i + 1 == texto.Length) { salida.Append(texto[i]); continue; }
            i++;
            salida.Append(texto[i] is 'n' or 'N' ? '\n' : texto[i]);
        }
        return salida.ToString();
    }
}
