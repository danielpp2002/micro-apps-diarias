using PagoGuardias.Api.Dominio;

namespace PagoGuardias.Tests;

public class LectorCalendarioTests
{
    private const string Ana = "SUMMARY:Guardia de soporte: Ana";
    private static Calendario Leer(string texto) => LectorCalendario.Leer(texto, Datos.PrimerDia);
    private static Calendario LeerEvento(params string[] lineas) => Leer(Datos.Evento(string.Join("\r\n", lineas)));

    [Theory]
    [InlineData("DTSTART:20261228T130000Z", "DTEND:20261229T130000Z")]
    [InlineData("DTSTART;TZID=America/Bogota:20261228T080000", "DTEND;TZID=America/Bogota:20261229T080000")]
    [InlineData("DTSTART;TZID=\"SA Pacific Standard Time\":20261228T080000", "DTEND;TZID=\"SA Pacific Standard Time\":20261229T080000")]
    [InlineData("DTSTART;TZID=Europe/Madrid:20261228T140000", "DTEND;TZID=Europe/Madrid:20261229T140000")]
    [InlineData("DTSTART:20261228T080000", "DTEND:20261229T080000")]
    [InlineData("DTSTART:20261228T080000", "DURATION:P1D")]
    [InlineData("DTSTART:20261228T080000", "DURATION:PT24H")]
    public void Convierte_cualquier_zona_a_hora_de_Colombia(string inicio, string fin)
    {
        var guardia = Assert.Single(LeerEvento(Ana, inicio, fin).Guardias);
        Assert.Equal(new Guardia("Ana", new(2026, 12, 28, 8, 0, 0), new(2026, 12, 29, 8, 0, 0)), guardia);
    }

    [Theory]
    [InlineData("DTEND;VALUE=DATE:20261230", 2)]
    [InlineData("X-NADA:1", 1)]
    public void Lee_dias_completos(string fin, int dias)
    {
        var guardia = Assert.Single(LeerEvento(Ana, "DTSTART;VALUE=DATE:20261228", fin).Guardias);
        Assert.Equal(new DateTime(2026, 12, 28), guardia.Inicio);
        Assert.Equal(TimeSpan.FromDays(dias), guardia.Fin - guardia.Inicio);
    }

    [Theory]
    [InlineData("SUMMARY:Guardia de soporte: Ana", "Ana")]
    [InlineData("SUMMARY:guardia: Ana", "Ana")]
    [InlineData("SUMMARY;LANGUAGE=es:Guardia de Equipo A: B: Ana  María ", "Ana María")]
    [InlineData("SUMMARY:Guardia de Redes\\, sede norte: Peña\\, Ana", "Peña, Ana")]
    [InlineData("SUMMARY:Guardia de soporte: Ana Ma\r\n ría", "Ana María")]
    public void Saca_la_persona_del_titulo(string resumen, string persona)
    {
        var calendario = LeerEvento(resumen, "DTSTART:20261228T130000Z", "DTEND:20261229T130000Z");
        Assert.Equal(persona, Assert.Single(calendario.Guardias).Persona);
    }

    [Theory]
    [InlineData("SUMMARY:Cena del equipo", "DTSTART:20261228T130000Z", "DTEND:20261229T130000Z", "no empieza por")]
    [InlineData("SUMMARY:Guardia de Ana", "DTSTART:20261228T130000Z", "DTEND:20261229T130000Z", "no dice de quién")]
    [InlineData(Ana + "\r\nSTATUS:CANCELLED", "DTSTART:20261228T130000Z", "DTEND:20261229T130000Z", "cancelado")]
    [InlineData(Ana + "\r\nRRULE:FREQ=WEEKLY", "DTSTART:20261228T130000Z", "DTEND:20261229T130000Z", "repetido")]
    [InlineData(Ana, "X-NADA:1", "DTEND:20261229T130000Z", "fecha de inicio")]
    [InlineData(Ana, "DTSTART:20261228T130000Z", "X-NADA:1", "hora de fin")]
    [InlineData(Ana, "DTSTART:20261228T130000Z", "DTEND:20261228T130000Z", "antes de empezar")]
    [InlineData(Ana, "DTSTART:20261228T130000Z", "DTEND:20270228T130000Z", "más de 31 días")]
    [InlineData(Ana, "DTSTART:20250601T130000Z", "DTEND:20250602T130000Z", "anterior al 2025-07-15")]
    [InlineData(Ana, "DTSTART:28/12/2026", "DTEND:20261229T130000Z", "No se entiende la fecha")]
    [InlineData(Ana, "DTSTART:20261228T130000Z", "DURATION:un rato", "No se entiende la duración")]
    [InlineData(Ana, "DTSTART;VALUE=DATE:99991231", "X-NADA:1", "demasiado lejos")]
    [InlineData(Ana, "DTSTART;TZID=Marte/Base:20261228T080000", "DTEND;TZID=Marte/Base:20261229T080000", "zona horaria")]
    public void Lo_que_no_puede_pagar_lo_devuelve_con_el_motivo(string resumen, string inicio, string fin, string motivo)
    {
        var calendario = LeerEvento(resumen, inicio, fin);
        Assert.Empty(calendario.Guardias);
        Assert.Contains(motivo, Assert.Single(calendario.Ignorados).Motivo);
    }

    [Fact]
    public void Una_alarma_no_cambia_la_duracion_del_evento()
    {
        var calendario = LeerEvento("BEGIN:VALARM", "DURATION:PT5M", "SUMMARY:Aviso", "END:VALARM",
            Ana, "DTSTART:20261228T080000", "DURATION:PT12H");
        Assert.Equal(TimeSpan.FromHours(12), Assert.Single(calendario.Guardias).Fin - calendario.Guardias[0].Inicio);
    }

    [Fact]
    public void Rechaza_un_texto_que_no_es_calendario() =>
        Assert.Equal("calendario", Assert.Throws<SolicitudInvalidaException>(() => Leer("Fecha;Persona")).Campo);

    [Fact]
    public void Rechaza_demasiados_eventos()
    {
        var eventos = string.Concat(Enumerable.Repeat("BEGIN:VEVENT\nEND:VEVENT\n", LectorCalendario.MaximoEventos + 1));
        Assert.Throws<SolicitudInvalidaException>(() => Leer($"BEGIN:VCALENDAR\n{eventos}END:VCALENDAR"));
    }
}
