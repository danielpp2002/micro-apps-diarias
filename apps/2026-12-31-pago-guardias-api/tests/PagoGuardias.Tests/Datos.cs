using PagoGuardias.Api.Dominio;

namespace PagoGuardias.Tests;

internal static class Datos
{
    public static readonly DateOnly PrimerDia = new(2025, 7, 15);

    /// <summary>La misma tabla de appsettings.json; ApiTests comprueba la real.</summary>
    public static readonly Normas Normas = new()
    {
        FinNocturno = new(6, 0), ExtraDiurna = 0.25m, ExtraNocturna = 0.75m,
        Vigencias =
        [
            new() { Desde = PrimerDia, HorasMes = 220, InicioNocturno = new(21, 0), Dominical = 0.80m },
            new() { Desde = new(2025, 12, 25), HorasMes = 220, InicioNocturno = new(19, 0), Dominical = 0.80m },
            new() { Desde = new(2026, 7, 1), HorasMes = 220, InicioNocturno = new(19, 0), Dominical = 0.90m },
            new() { Desde = new(2026, 7, 15), HorasMes = 210, InicioNocturno = new(19, 0), Dominical = 0.90m },
            new() { Desde = new(2027, 7, 1), HorasMes = 210, InicioNocturno = new(19, 0), Dominical = 1.00m },
        ],
    };

    public static string Evento(string propiedades) =>
        $"BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\n{propiedades}\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n";

    /// <summary>Guardias con fechas en hora de Colombia: <c>("Ana", "2026-12-28 08:00", "2026-12-29 08:00")</c>.</summary>
    public static string Calendario(params (string Persona, string Inicio, string Fin)[] guardias) =>
        "BEGIN:VCALENDAR\r\n" + string.Concat(guardias.Select(g =>
            $"BEGIN:VEVENT\r\nSUMMARY:Guardia de soporte: {g.Persona}\r\nDTSTART:{Local(g.Inicio)}\r\nDTEND:{Local(g.Fin)}\r\nEND:VEVENT\r\n"))
        + "END:VCALENDAR\r\n";

    public static Solicitud Solicitud(string calendario, params (string Persona, string Inicio, string Fin)[] atenciones) =>
        new(calendario, null, null, new(3000, 4000, 5000), null,
            // 4.200.000 / 210 = 20.000 por hora: las cuentas se pueden comprobar a mano.
            [new("Ana", 4_200_000), new("Luis", 2_100_000)],
            [.. atenciones.Select(a => new Atencion(a.Persona, DateTime.Parse(a.Inicio), DateTime.Parse(a.Fin)))]);

    public static Liquidacion Liquidar(Solicitud solicitud) => new Liquidador(Normas).Liquidar(solicitud);

    private static string Local(string fecha) => DateTime.Parse(fecha).ToString("yyyyMMdd'T'HHmmss");
}
