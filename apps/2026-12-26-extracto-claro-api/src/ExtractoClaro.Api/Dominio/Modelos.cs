namespace ExtractoClaro.Api.Dominio;

public enum TipoMovimiento
{
    Gasto,
    Ingreso,
    Devolucion,
    MovimientoPropio
}

/// <summary>Movimiento leído del extracto. El valor es negativo cuando sale dinero de la cuenta.</summary>
public record Movimiento(int Linea, DateOnly Fecha, string Descripcion, decimal Valor);

public record FilaIgnorada(int Linea, string Motivo);

public record FormatoDetectado(string Separador, string FormatoFecha, IReadOnlyList<string> Columnas);

public record ExtractoLeido(
    FormatoDetectado Formato,
    IReadOnlyList<Movimiento> Movimientos,
    IReadOnlyList<FilaIgnorada> FilasIgnoradas);

public record MovimientoCategorizado(
    int Linea, DateOnly Fecha, string Descripcion, decimal Valor, string Categoria, TipoMovimiento Tipo);

public record ResumenMes(string Mes, decimal Ingresos, decimal Gastos, decimal Neto);

public record ResumenCategoria(string Categoria, decimal Total, decimal Porcentaje, int Movimientos);

public record CobroRecurrente(
    string Comercio, string Categoria, int Cobros, decimal UltimoValor, DateOnly UltimaFecha,
    decimal CostoAnualEstimado, decimal VariacionPorcentual);

public record PosibleDuplicado(string Descripcion, decimal Valor, IReadOnlyList<DateOnly> Fechas, IReadOnlyList<int> Lineas);

public record ComercioFrecuente(string Comercio, int Compras, decimal Total);

public record GastosHormiga(decimal Umbral, int Compras, decimal Total, IReadOnlyList<ComercioFrecuente> Comercios);

public record CostosBancarios(decimal Total, decimal CuatroPorMil, decimal ComisionesYOtros);

public record AnalisisExtracto(
    FormatoDetectado Formato,
    DateOnly Desde,
    DateOnly Hasta,
    decimal Ingresos,
    decimal Gastos,
    decimal Neto,
    decimal MovimientosPropios,
    IReadOnlyList<ResumenMes> Meses,
    IReadOnlyList<ResumenCategoria> Categorias,
    CostosBancarios CostosBancarios,
    IReadOnlyList<CobroRecurrente> CobrosRecurrentes,
    IReadOnlyList<PosibleDuplicado> PosiblesDuplicados,
    GastosHormiga GastosHormiga,
    IReadOnlyList<MovimientoCategorizado> Movimientos,
    IReadOnlyList<FilaIgnorada> FilasIgnoradas,
    IReadOnlyList<string> Avisos);

/// <summary>El archivo no se puede interpretar como un extracto. El mensaje está pensado para el usuario.</summary>
public class ExtractoInvalidoException(string mensaje) : Exception(mensaje);
