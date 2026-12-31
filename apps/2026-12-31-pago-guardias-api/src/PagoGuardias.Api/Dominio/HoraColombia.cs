namespace PagoGuardias.Api.Dominio;

/// <summary>Colombia no cambia de hora: siempre está en UTC-5.</summary>
public static class HoraColombia
{
    private static readonly TimeSpan Diferencia = TimeSpan.FromHours(-5);

    /// <summary>Una fecha sin zona ya está en hora de Colombia. Con zona, se convierte.</summary>
    public static DateTime De(DateTime fecha) => fecha.Kind == DateTimeKind.Unspecified
        ? fecha
        : DateTime.SpecifyKind(fecha.ToUniversalTime() + Diferencia, DateTimeKind.Unspecified);
}
