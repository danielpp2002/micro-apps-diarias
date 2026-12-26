namespace ExtractoClaro.Api.Dominio;

public class ReglaCategoria
{
    public string Categoria { get; set; } = "";
    public List<string> Palabras { get; set; } = [];
}

/// <summary>Reglas que se leen de la sección "Categorias" de appsettings.json.</summary>
public class OpcionesCategorias
{
    public List<ReglaCategoria> Reglas { get; set; } = [];

    /// <summary>Categoría de traslados entre cuentas propias: ni gasto ni ingreso.</summary>
    public string MovimientosPropios { get; set; } = "Movimientos propios";
    public string CostosBancarios { get; set; } = "Costos bancarios";
}

public class Categorizador
{
    public const string SinCategoria = "Sin categoría";
    public const string Ingresos = "Ingresos";

    private static readonly string[] PalabrasDevolucion =
        ["DEVOLUCION", "REVERSO", "REVERSION", "REINTEGRO", "ANULACION"];

    private readonly OpcionesCategorias _opciones;
    private readonly List<(string Frase, string Categoria)> _frases;

    /// <param name="opciones">Reglas generales.</param>
    /// <param name="propias">Reglas de la persona: siempre ganan a las generales.</param>
    public Categorizador(OpcionesCategorias opciones, IEnumerable<ReglaCategoria>? propias = null)
    {
        _opciones = opciones;
        // Dentro de cada grupo gana la frase más larga: "UBER EATS" antes que "UBER".
        _frases = [.. Ordenar(propias ?? []), .. Ordenar(opciones.Reglas)];
    }

    private static IEnumerable<(string, string)> Ordenar(IEnumerable<ReglaCategoria> reglas) =>
        reglas.SelectMany(r => r.Palabras.Select(p => (Frase: Texto.Normalizar(p), r.Categoria)))
            .Where(r => r.Frase.Length > 0)
            .OrderByDescending(r => r.Frase.Length);

    public MovimientoCategorizado Categorizar(Movimiento m)
    {
        var texto = Texto.Normalizar(m.Descripcion);
        var encontrada = _frases.FirstOrDefault(f => Texto.ContieneFrase(texto, f.Frase)).Categoria;

        var (tipo, categoria) = (m.Valor, encontrada) switch
        {
            (_, not null) when encontrada == _opciones.MovimientosPropios => (TipoMovimiento.MovimientoPropio, encontrada),
            ( < 0, _) => (TipoMovimiento.Gasto, encontrada ?? SinCategoria),
            _ when PalabrasDevolucion.Any(p => Texto.ContieneFrase(texto, p)) =>
                (TipoMovimiento.Devolucion, encontrada ?? SinCategoria),
            _ => (TipoMovimiento.Ingreso, Ingresos)
        };
        return new MovimientoCategorizado(m.Linea, m.Fecha, m.Descripcion, m.Valor, categoria, tipo);
    }

    /// <summary>Lee reglas escritas como "tienda don pepe=Mercado".</summary>
    public static List<ReglaCategoria> LeerReglasPropias(IEnumerable<string> reglas)
    {
        var resultado = new List<ReglaCategoria>();
        foreach (var regla in reglas.Where(r => !string.IsNullOrWhiteSpace(r)))
        {
            var partes = regla.Split('=', 2, StringSplitOptions.TrimEntries);
            if (partes.Length != 2 || Texto.Normalizar(partes[0]).Length == 0 || partes[1].Length == 0)
                throw new ExtractoInvalidoException($"La regla \"{regla.Trim()}\" no es válida. Escríbela como texto=Categoría.");
            resultado.Add(new ReglaCategoria { Categoria = partes[1], Palabras = [partes[0]] });
        }
        return resultado;
    }
}
