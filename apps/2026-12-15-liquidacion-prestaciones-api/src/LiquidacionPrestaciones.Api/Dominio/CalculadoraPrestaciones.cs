namespace LiquidacionPrestaciones.Api.Dominio;

/// <summary>
/// Calcula cesantías, intereses sobre cesantías, prima de servicios y vacaciones
/// a una fecha de corte, según el Código Sustantivo del Trabajo.
/// </summary>
public sealed class CalculadoraPrestaciones(TablaParametros tabla)
{
    private const decimal TasaInteresesCesantias = 0.12m;
    private const int SalariosMinimosParaAuxilio = 2;
    private const int SalariosMinimosIntegral = 13;
    private const decimal DiasVacacionesPorAnio = 15m;

    public ResultadoLiquidacion Calcular(SolicitudLiquidacion s)
    {
        var parametros = tabla.Buscar(s.FechaCorte.Year);
        Validar(s, parametros);

        var notas = new List<string>();
        var incluyeAuxilio = !s.SalarioIntegral
            && s.SalarioMensual <= SalariosMinimosParaAuxilio * parametros!.SalarioMinimo;
        var basePrestaciones = s.SalarioMensual + (incluyeAuxilio ? parametros!.AuxilioTransporte : 0);
        if (incluyeAuxilio)
            notas.Add("El salario no supera 2 SMMLV: el auxilio de transporte se suma a la base de cesantías y prima.");

        var conceptos = new List<ConceptoLiquidado>();

        if (s.SalarioIntegral)
        {
            notas.Add("Salario integral: ya incluye el factor prestacional, por eso no se liquidan cesantías, intereses ni prima.");
        }
        else
        {
            // Cesantías del año en curso (se asume que los años anteriores ya se consignaron al fondo).
            var inicioAnio = Mayor(s.FechaIngreso, new DateOnly(s.FechaCorte.Year, 1, 1));
            var diasAnio = Dias360.Entre(inicioAnio, s.FechaCorte);
            var cesantias = Redondear(basePrestaciones * diasAnio / 360m);
            conceptos.Add(new("Cesantías", inicioAnio, s.FechaCorte, diasAnio, basePrestaciones, cesantias,
                "base × días / 360"));

            var intereses = Redondear(cesantias * diasAnio * TasaInteresesCesantias / 360m);
            conceptos.Add(new("Intereses sobre cesantías", inicioAnio, s.FechaCorte, diasAnio, cesantias, intereses,
                "cesantías × días × 12% / 360"));

            var inicioSemestre = Mayor(s.FechaIngreso, new DateOnly(s.FechaCorte.Year, s.FechaCorte.Month <= 6 ? 1 : 7, 1));
            var diasSemestre = Dias360.Entre(inicioSemestre, s.FechaCorte);
            var prima = Redondear(basePrestaciones * diasSemestre / 360m);
            conceptos.Add(new("Prima de servicios", inicioSemestre, s.FechaCorte, diasSemestre, basePrestaciones, prima,
                "base × días del semestre / 360"));
        }

        var diasTotales = Dias360.Entre(s.FechaIngreso, s.FechaCorte);
        var diasCausados = diasTotales * DiasVacacionesPorAnio / 360m;
        var diasPendientes = Math.Max(0, diasCausados - s.DiasVacacionesDisfrutadas);
        var vacaciones = Redondear(s.SalarioMensual / 30m * diasPendientes);
        conceptos.Add(new("Vacaciones pendientes", s.FechaIngreso, s.FechaCorte, diasTotales, s.SalarioMensual, vacaciones,
            $"salario / 30 × {Math.Round(diasPendientes, 2)} días pendientes (15 hábiles por año, sin auxilio)"));
        if (s.DiasVacacionesDisfrutadas > diasCausados)
            notas.Add("Los días de vacaciones disfrutados superan los causados: el saldo de vacaciones queda en cero.");

        return new ResultadoLiquidacion(
            parametros!.Anio,
            parametros.SalarioMinimo,
            incluyeAuxilio,
            basePrestaciones,
            diasTotales,
            conceptos,
            conceptos.Sum(c => c.Valor),
            notas);
    }

    private static void Validar(SolicitudLiquidacion s, ParametrosAnuales? parametros)
    {
        var errores = new Dictionary<string, string[]>();
        void Agregar(string campo, string mensaje) => errores[campo] = [mensaje];

        if (parametros is null)
            Agregar(nameof(s.FechaCorte), $"No hay salario mínimo configurado para {s.FechaCorte.Year}.");
        if (s.FechaCorte < s.FechaIngreso)
            Agregar(nameof(s.FechaCorte), "La fecha de corte no puede ser anterior a la fecha de ingreso.");
        if (s.DiasVacacionesDisfrutadas < 0)
            Agregar(nameof(s.DiasVacacionesDisfrutadas), "Los días de vacaciones disfrutados no pueden ser negativos.");

        if (s.SalarioMensual <= 0)
            Agregar(nameof(s.SalarioMensual), "El salario debe ser mayor que cero.");
        else if (parametros is not null && s.SalarioIntegral && s.SalarioMensual < SalariosMinimosIntegral * parametros.SalarioMinimo)
            Agregar(nameof(s.SalarioMensual), $"El salario integral debe ser de al menos {SalariosMinimosIntegral} SMMLV ({SalariosMinimosIntegral * parametros.SalarioMinimo:N0}).");
        else if (parametros is not null && s.SalarioMensual < parametros.SalarioMinimo)
            Agregar(nameof(s.SalarioMensual), $"El salario no puede ser inferior al mínimo de {parametros.Anio} ({parametros.SalarioMinimo:N0}).");

        if (errores.Count > 0) throw new ErrorValidacion(errores);
    }

    private static DateOnly Mayor(DateOnly a, DateOnly b) => a > b ? a : b;

    private static decimal Redondear(decimal valor) => Math.Round(valor, 0, MidpointRounding.AwayFromZero);
}
