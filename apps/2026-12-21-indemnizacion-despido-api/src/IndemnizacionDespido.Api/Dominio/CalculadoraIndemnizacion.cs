namespace IndemnizacionDespido.Api.Dominio;

/// <summary>
/// Indemnización por terminación del contrato sin justa causa por parte del empleador,
/// según el artículo 64 del Código Sustantivo del Trabajo (modificado por la Ley 789 de 2002).
/// </summary>
public sealed class CalculadoraIndemnizacion(TablaSalarioMinimo tabla)
{
    private const int DiasPorAnio = 360;
    private const int SalariosMinimosTope = 10;
    private const int DiasMinimosObraLabor = 15;

    /// <summary>Vigencia de la Ley 789: quien tenía 10 años de servicio en esa fecha conserva el régimen anterior.</summary>
    private static readonly DateOnly VigenciaLey789 = new(2002, 12, 27);

    public ResultadoIndemnizacion Calcular(SolicitudIndemnizacion s)
    {
        var minimo = tabla.Buscar(s.FechaTerminacion.Year);
        Validar(s, minimo);

        var salarioDiario = s.SalarioMensual / 30m;
        var tiempo = TiempoServicio.DesdeDias(Dias360.Entre(s.FechaIngreso, s.FechaTerminacion));
        var notas = new List<string>();
        var salariosMinimos = Math.Round(s.SalarioMensual / minimo!.Valor, 2, MidpointRounding.AwayFromZero);

        var (regla, lineas) = s.ConJustaCausa
            ? ("Despido con justa causa", new List<LineaCalculo>())
            : s.TipoContrato switch
            {
                TipoContrato.Indefinido => Indefinido(s, tiempo, minimo, notas),
                TipoContrato.TerminoFijo => TerminoFijo(s),
                TipoContrato.ObraLabor => ObraLabor(s, notas),
                _ => throw new ArgumentOutOfRangeException(nameof(s), s.TipoContrato, "Tipo de contrato no soportado."),
            };

        if (s.ConJustaCausa)
            notas.Add("Con justa causa comprobada (art. 62 CST) el empleador no debe indemnización. Igual se pagan salarios y prestaciones pendientes.");
        notas.Add("La indemnización se suma a la liquidación de prestaciones (cesantías, intereses, prima y vacaciones), no la reemplaza.");

        var dias = lineas.Sum(l => l.DiasSalario);
        return new ResultadoIndemnizacion(
            s.TipoContrato,
            minimo.Anio,
            minimo.Valor,
            salariosMinimos,
            tiempo,
            Redondear(salarioDiario),
            Math.Round(dias, 2, MidpointRounding.AwayFromZero),
            Redondear(salarioDiario * dias),
            regla,
            lineas,
            notas);
    }

    private static (string, List<LineaCalculo>) Indefinido(
        SolicitudIndemnizacion s, TiempoServicio tiempo, SalarioMinimoAnual minimo, List<string> notas)
    {
        var salarioAlto = s.SalarioMensual >= SalariosMinimosTope * minimo.Valor;
        var (diasPrimerAnio, diasPorAnioAdicional) = salarioAlto ? (20m, 15m) : (30m, 20m);

        var lineas = new List<LineaCalculo>
        {
            new("Primer año (o fracción)", diasPrimerAnio,
                $"{diasPrimerAnio} días de salario si el tiempo de servicio es de hasta un año"),
        };

        var diasAdicionales = Math.Max(0, tiempo.DiasTotales - DiasPorAnio);
        if (diasAdicionales > 0)
        {
            var dias = diasPorAnioAdicional * diasAdicionales / DiasPorAnio;
            var tiempoAdicional = TiempoServicio.DesdeDias(diasAdicionales);
            lineas.Add(new("Años siguientes al primero", dias,
                $"{diasPorAnioAdicional} días por año, proporcional: {tiempoAdicional} ({diasAdicionales} días) × {diasPorAnioAdicional} / 360"));
        }

        if (s.FechaIngreso.AddYears(10) <= VigenciaLey789)
            notas.Add("Tenía 10 o más años de servicio al 27 de diciembre de 2002: puede aplicar el régimen de transición de la Ley 789 (tabla anterior, más favorable). Este cálculo usa la tabla actual.");

        var regla = salarioAlto
            ? $"Indefinido con salario igual o superior a {SalariosMinimosTope} SMMLV: 20 días el primer año y 15 por cada año adicional"
            : $"Indefinido con salario inferior a {SalariosMinimosTope} SMMLV: 30 días el primer año y 20 por cada año adicional";
        return (regla, lineas);
    }

    private static (string, List<LineaCalculo>) TerminoFijo(SolicitudIndemnizacion s)
    {
        var faltantes = DiasFaltantes(s);
        return ("Término fijo: salarios del tiempo que faltaba para cumplir el plazo pactado",
        [
            new("Tiempo faltante del contrato", faltantes,
                $"Del {s.FechaTerminacion.AddDays(1):yyyy-MM-dd} al {s.FechaFinPactada:yyyy-MM-dd}: {TiempoServicio.DesdeDias(faltantes)}"),
        ]);
    }

    private static (string, List<LineaCalculo>) ObraLabor(SolicitudIndemnizacion s, List<string> notas)
    {
        var faltantes = DiasFaltantes(s);
        if (faltantes < DiasMinimosObraLabor)
            notas.Add($"Faltaban {faltantes} día(s) para terminar la obra: se aplica el mínimo legal de {DiasMinimosObraLabor} días.");
        return ($"Obra o labor: salarios del tiempo que faltaba para terminar la obra, mínimo {DiasMinimosObraLabor} días",
        [
            new("Tiempo faltante de la obra", Math.Max(faltantes, DiasMinimosObraLabor),
                $"Estimado hasta el {s.FechaFinPactada:yyyy-MM-dd}: {faltantes} día(s), mínimo {DiasMinimosObraLabor}"),
        ]);
    }

    /// <summary>Días desde el día siguiente a la terminación hasta la fecha pactada, inclusive.</summary>
    private static int DiasFaltantes(SolicitudIndemnizacion s) =>
        s.FechaFinPactada is { } fin && fin > s.FechaTerminacion
            ? Dias360.Entre(s.FechaTerminacion.AddDays(1), fin)
            : 0;

    private static void Validar(SolicitudIndemnizacion s, SalarioMinimoAnual? minimo)
    {
        var errores = new Dictionary<string, string[]>();
        void Agregar(string campo, string mensaje) => errores[campo] = [mensaje];

        if (!Enum.IsDefined(s.TipoContrato))
            Agregar(nameof(s.TipoContrato), "Tipo de contrato no válido. Usa Indefinido, TerminoFijo u ObraLabor.");
        if (minimo is null)
            Agregar(nameof(s.FechaTerminacion), $"No hay salario mínimo configurado para {s.FechaTerminacion.Year}.");
        if (s.FechaTerminacion < s.FechaIngreso)
            Agregar(nameof(s.FechaTerminacion), "La fecha de terminación no puede ser anterior a la fecha de ingreso.");
        if (minimo is not null && s.SalarioMensual < minimo.Valor)
            Agregar(nameof(s.SalarioMensual), $"El salario no puede ser inferior al mínimo de {minimo.Anio} ({minimo.Valor:N0}).");

        if (s.TipoContrato is TipoContrato.TerminoFijo or TipoContrato.ObraLabor)
        {
            var nombre = s.TipoContrato == TipoContrato.TerminoFijo
                ? "la fecha de vencimiento del contrato"
                : "la fecha estimada de terminación de la obra";
            if (s.FechaFinPactada is null)
                Agregar(nameof(s.FechaFinPactada), $"Indica {nombre}.");
            else if (s.FechaFinPactada < s.FechaIngreso)
                Agregar(nameof(s.FechaFinPactada), $"{char.ToUpper(nombre[0])}{nombre[1..]} no puede ser anterior al ingreso.");
            else if (s.TipoContrato == TipoContrato.TerminoFijo && s.FechaFinPactada <= s.FechaTerminacion)
                Agregar(nameof(s.FechaFinPactada),
                    "Si el contrato a término fijo terminó en su fecha de vencimiento (o después) no hay despido sin justa causa que indemnizar.");
        }

        if (errores.Count > 0) throw new ErrorValidacion(errores);
    }

    private static decimal Redondear(decimal valor) => Math.Round(valor, 0, MidpointRounding.AwayFromZero);
}
