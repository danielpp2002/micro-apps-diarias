namespace PagoGuardias.Api.Dominio;

/// <summary>Reglas que rigen desde una fecha hasta la siguiente vigencia.</summary>
public record Vigencia
{
    public DateOnly Desde { get; init; }
    /// <summary>Horas con las que se divide el salario mensual para hallar la hora ordinaria.</summary>
    public int HorasMes { get; init; }
    public TimeOnly InicioNocturno { get; init; }
    public decimal Dominical { get; init; }
}

public class Normas
{
    public TimeOnly FinNocturno { get; init; }
    public decimal ExtraDiurna { get; init; }
    public decimal ExtraNocturna { get; init; }
    public List<Vigencia> Vigencias { get; init; } = [];

    public DateOnly PrimerDia => Vigencias[0].Desde;

    public Vigencia En(DateOnly fecha) => Vigencias.Last(v => v.Desde <= fecha);

    /// <summary>Es mejor que la app no arranque a que liquide con una tabla incompleta.</summary>
    public bool SonValidas() =>
        Vigencias.Count > 0
        && ExtraDiurna > 0 && ExtraNocturna > 0
        && Vigencias.All(v => v.HorasMes > 0 && v.Dominical > 0 && v.InicioNocturno > FinNocturno)
        && Vigencias.Zip(Vigencias.Skip(1)).All(p => p.First.Desde < p.Second.Desde);
}
