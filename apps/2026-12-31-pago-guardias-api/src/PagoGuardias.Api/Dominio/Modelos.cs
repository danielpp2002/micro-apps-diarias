namespace PagoGuardias.Api.Dominio;

// --- Entrada: todo puede faltar en el JSON; el Validador lo revisa -------------------------------------------

public record Solicitud(
    string? Calendario, DateOnly? Desde, DateOnly? Hasta, Tarifas? Tarifas, Jornada? Jornada,
    List<Persona?>? Personas, List<Atencion?>? Atenciones);

/// <summary>Lo que paga la empresa por cada hora disponible, según el día.</summary>
public record Tarifas(decimal? Habil, decimal? Sabado, decimal? DomingoFestivo);

/// <summary>Horario ordinario de lunes a viernes (y sábado si aplica). Ya lo cubre el salario.</summary>
public record Jornada(TimeOnly? Inicio, TimeOnly? Fin, bool IncluyeSabado = false);

public record Persona(string? Nombre, decimal? SalarioMensual);

/// <summary>Tiempo trabajado de verdad durante una guardia.</summary>
public record Atencion(string? Persona, DateTime? Inicio, DateTime? Fin);

// --- Salida ---------------------------------------------------------------------------------------------------

public enum TipoDia { Habil, Sabado, DomingoFestivo }

public record LineaDisponibilidad(TipoDia Dia, decimal Horas, decimal ValorHora, decimal Valor);

/// <param name="Factor">1,25 es la hora completa más el 25 %.</param>
public record LineaExtra(string Concepto, decimal Horas, decimal HoraOrdinaria, decimal Factor, decimal Valor);

public record PagoPersona(
    string Persona, int Guardias, decimal HorasDisponible, decimal HorasExtra,
    IReadOnlyList<LineaDisponibilidad> Disponibilidad, IReadOnlyList<LineaExtra> Extras,
    decimal TotalDisponibilidad, decimal TotalExtras, decimal Total, IReadOnlyList<string> Avisos);

public record Liquidacion(
    DateOnly? Desde, DateOnly? Hasta, IReadOnlyList<PagoPersona> Personas, decimal Total,
    IReadOnlyList<EventoIgnorado> EventosIgnorados);
