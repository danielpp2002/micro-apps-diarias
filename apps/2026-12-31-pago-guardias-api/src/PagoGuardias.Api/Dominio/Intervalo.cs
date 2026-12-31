namespace PagoGuardias.Api.Dominio;

/// <summary>Tramo <c>[Inicio, Fin)</c> en hora de Colombia.</summary>
public readonly record struct Intervalo(DateTime Inicio, DateTime Fin)
{
    public bool Vacio => Fin <= Inicio;
    public TimeSpan Duracion => Vacio ? TimeSpan.Zero : Fin - Inicio;

    public Intervalo Cruce(Intervalo otro) =>
        new(Inicio > otro.Inicio ? Inicio : otro.Inicio, Fin < otro.Fin ? Fin : otro.Fin);

    /// <summary>Junta los tramos que se tocan o se cruzan, para que ninguna hora cuente dos veces.</summary>
    public static List<Intervalo> Unir(IEnumerable<Intervalo> tramos)
    {
        var unidos = new List<Intervalo>();
        foreach (var t in tramos.Where(t => !t.Vacio).OrderBy(t => t.Inicio))
        {
            if (unidos.Count > 0 && t.Inicio <= unidos[^1].Fin)
                unidos[^1] = unidos[^1] with { Fin = t.Fin > unidos[^1].Fin ? t.Fin : unidos[^1].Fin };
            else
                unidos.Add(t);
        }
        return unidos;
    }

    /// <summary>Lo que queda de <paramref name="tramos"/> al quitarles <paramref name="quitar"/>. Ambas listas deben venir de <see cref="Unir"/>.</summary>
    public static IEnumerable<Intervalo> Restar(IEnumerable<Intervalo> tramos, IReadOnlyCollection<Intervalo> quitar)
    {
        foreach (var tramo in tramos)
        {
            var resto = tramo;
            foreach (var q in quitar.Where(q => !q.Cruce(tramo).Vacio))
            {
                if (q.Inicio > resto.Inicio) yield return resto with { Fin = q.Inicio };
                resto = resto with { Inicio = q.Fin };
            }
            if (!resto.Vacio) yield return resto;
        }
    }
}
