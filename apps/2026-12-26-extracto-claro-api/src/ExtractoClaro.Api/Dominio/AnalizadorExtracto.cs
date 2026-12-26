namespace ExtractoClaro.Api.Dominio;

public class AnalizadorExtracto(OpcionesCategorias opciones)
{
    public const decimal UmbralHormigaPorDefecto = 20_000m;
    private const decimal MinimoDuplicado = 10_000m;
    private const int CobrosMinimos = 3;
    private const decimal CambioMaximoEntreCobros = 0.25m;

    private static readonly string[] PalabrasCuatroPorMil = ["4X1000", "4 X 1000", "4 POR MIL", "GMF", "GRAVAMEN"];

    public AnalisisExtracto Analizar(
        string texto, IEnumerable<ReglaCategoria>? reglasPropias = null, decimal umbralHormiga = UmbralHormigaPorDefecto)
    {
        var extracto = LectorExtracto.Leer(texto);
        var categorizador = new Categorizador(opciones, reglasPropias);
        var movimientos = extracto.Movimientos.Select(categorizador.Categorizar)
            .OrderBy(m => m.Fecha).ThenBy(m => m.Linea).ToList();

        var ingresos = SumarIngresos(movimientos);
        var gastos = SumarGastos(movimientos);

        return new AnalisisExtracto(
            extracto.Formato,
            movimientos[0].Fecha,
            movimientos[^1].Fecha,
            ingresos,
            gastos,
            ingresos - gastos,
            movimientos.Where(m => m.Tipo == TipoMovimiento.MovimientoPropio).Sum(m => m.Valor),
            ResumirMeses(movimientos),
            ResumirCategorias(movimientos),
            SumarCostosBancarios(movimientos),
            BuscarRecurrentes(movimientos),
            BuscarDuplicados(movimientos),
            BuscarHormigas(movimientos, umbralHormiga),
            movimientos,
            extracto.FilasIgnoradas,
            Avisar(extracto, movimientos));
    }

    private static decimal SumarIngresos(IEnumerable<MovimientoCategorizado> movimientos) =>
        movimientos.Where(m => m.Tipo == TipoMovimiento.Ingreso).Sum(m => m.Valor);

    /// <summary>Gasto neto: una devolución resta de lo gastado en vez de aparecer como ingreso.</summary>
    private static decimal SumarGastos(IEnumerable<MovimientoCategorizado> movimientos) =>
        -movimientos.Where(EsGastoODevolucion).Sum(m => m.Valor);

    private static bool EsGastoODevolucion(MovimientoCategorizado m) =>
        m.Tipo is TipoMovimiento.Gasto or TipoMovimiento.Devolucion;

    private static List<ResumenMes> ResumirMeses(List<MovimientoCategorizado> movimientos) =>
        movimientos.GroupBy(m => (m.Fecha.Year, m.Fecha.Month)).Select(g =>
        {
            var (ingresos, gastos) = (SumarIngresos(g), SumarGastos(g));
            return new ResumenMes($"{g.Key.Year:0000}-{g.Key.Month:00}", ingresos, gastos, ingresos - gastos);
        }).ToList();

    private static List<ResumenCategoria> ResumirCategorias(List<MovimientoCategorizado> movimientos)
    {
        var grupos = movimientos.Where(EsGastoODevolucion).GroupBy(m => m.Categoria)
            .Select(g => (Categoria: g.Key, Total: -g.Sum(m => m.Valor), Cantidad: g.Count()))
            .OrderByDescending(g => g.Total).ThenBy(g => g.Categoria, StringComparer.Ordinal).ToList();

        // Una categoría con más devoluciones que compras queda negativa y no participa en el porcentaje.
        var baseTotal = grupos.Where(g => g.Total > 0).Sum(g => g.Total);
        return grupos.Select(g => new ResumenCategoria(
            g.Categoria, g.Total, g.Total > 0 ? Porcentaje(g.Total, baseTotal) : 0, g.Cantidad)).ToList();
    }

    private CostosBancarios SumarCostosBancarios(List<MovimientoCategorizado> movimientos)
    {
        var costos = movimientos.Where(m => EsGastoODevolucion(m) && m.Categoria == opciones.CostosBancarios).ToList();
        var total = -costos.Sum(m => m.Valor);
        var cuatroPorMil = -costos.Where(m =>
        {
            var texto = Texto.Normalizar(m.Descripcion);
            return PalabrasCuatroPorMil.Any(p => Texto.ContieneFrase(texto, p));
        }).Sum(m => m.Valor);
        return new CostosBancarios(total, cuatroPorMil, total - cuatroPorMil);
    }

    /// <summary>Tres o más cobros del mismo comercio, cada uno más o menos un mes después del anterior y de valor parecido.</summary>
    private static List<CobroRecurrente> BuscarRecurrentes(List<MovimientoCategorizado> movimientos) =>
        movimientos.Where(m => m.Tipo == TipoMovimiento.Gasto)
            .GroupBy(m => Texto.Comercio(m.Descripcion))
            .Select(g => (Comercio: g.Key, Cobros: g.ToList()))
            .Where(g => g.Cobros.Count >= CobrosMinimos && g.Cobros.Zip(g.Cobros.Skip(1)).All(EsCobroMensual))
            .Select(g =>
            {
                var (primero, ultimo) = (-g.Cobros[0].Valor, -g.Cobros[^1].Valor);
                return new CobroRecurrente(g.Comercio, g.Cobros[^1].Categoria, g.Cobros.Count, ultimo,
                    g.Cobros[^1].Fecha, ultimo * 12, Porcentaje(ultimo - primero, primero));
            })
            .OrderByDescending(c => c.CostoAnualEstimado).ToList();

    private static bool EsCobroMensual((MovimientoCategorizado Anterior, MovimientoCategorizado Actual) par)
    {
        var dias = par.Actual.Fecha.DayNumber - par.Anterior.Fecha.DayNumber;
        var cambio = Math.Abs(par.Actual.Valor - par.Anterior.Valor) / Math.Abs(par.Anterior.Valor);
        return dias is >= 25 and <= 35 && cambio <= CambioMaximoEntreCobros;
    }

    /// <summary>Mismo comercio y mismo valor el mismo día o el siguiente. Es una pista para revisar, no una certeza.</summary>
    private List<PosibleDuplicado> BuscarDuplicados(List<MovimientoCategorizado> movimientos)
    {
        var resultado = new List<PosibleDuplicado>();
        var grupos = movimientos
            .Where(m => m.Tipo == TipoMovimiento.Gasto && m.Categoria != opciones.CostosBancarios && -m.Valor >= MinimoDuplicado)
            .GroupBy(m => (Comercio: Texto.Comercio(m.Descripcion), m.Valor));

        foreach (var grupo in grupos)
        {
            var racha = new List<MovimientoCategorizado>();
            void CerrarRacha()
            {
                if (racha.Count > 1)
                    resultado.Add(new PosibleDuplicado(grupo.Key.Comercio, -grupo.Key.Valor,
                        racha.Select(m => m.Fecha).ToList(), racha.Select(m => m.Linea).ToList()));
                racha.Clear();
            }

            foreach (var m in grupo)
            {
                if (racha.Count > 0 && m.Fecha.DayNumber - racha[^1].Fecha.DayNumber > 1) CerrarRacha();
                racha.Add(m);
            }
            CerrarRacha();
        }
        return resultado.OrderByDescending(d => d.Valor).ToList();
    }

    private GastosHormiga BuscarHormigas(List<MovimientoCategorizado> movimientos, decimal umbral)
    {
        var hormigas = movimientos.Where(m => m.Tipo == TipoMovimiento.Gasto
            && m.Categoria != opciones.CostosBancarios && -m.Valor <= umbral).ToList();
        var comercios = hormigas.GroupBy(m => Texto.Comercio(m.Descripcion))
            .Select(g => new ComercioFrecuente(g.Key, g.Count(), -g.Sum(m => m.Valor)))
            .OrderByDescending(c => c.Total).Take(5).ToList();
        return new GastosHormiga(umbral, hormigas.Count, -hormigas.Sum(m => m.Valor), comercios);
    }

    private static List<string> Avisar(ExtractoLeido extracto, List<MovimientoCategorizado> movimientos)
    {
        var avisos = new List<string>();
        if (extracto.Formato.FormatoFecha == "M/d/yyyy")
            avisos.Add("Las fechas se leyeron como mes/día/año porque así encajan más filas. Revisa que sea correcto.");
        if (movimientos.All(m => m.Valor > 0))
            avisos.Add("Todos los valores son positivos, así que nada se contó como gasto. Exporta el extracto con signo o con columnas de débito y crédito.");
        if (extracto.FilasIgnoradas.Count > 0)
            avisos.Add($"Filas que no se pudieron leer y no están en los totales: {extracto.FilasIgnoradas.Count}.");
        var sinCategoria = movimientos.Count(m => m.Categoria == Categorizador.SinCategoria);
        if (sinCategoria > 0)
            avisos.Add($"Movimientos sin categoría: {sinCategoria}. Puedes agregar reglas propias, por ejemplo: tienda don pepe=Mercado.");
        return avisos;
    }

    private static decimal Porcentaje(decimal parte, decimal total) =>
        total == 0 ? 0 : Math.Round(parte / total * 100, 1, MidpointRounding.AwayFromZero);
}
