package co.danielpena.parqueadero.runt;

/**
 * Fuente automática de datos del RUNT. Hoy hay una implementación con PlacApi (de pago)
 * y otra deshabilitada que se usa cuando no hay API key.
 */
public interface ProveedorRunt {

    boolean habilitado();

    String nombre();

    /**
     * @param placa         placa normalizada
     * @param tipoDocumento CC, CE, NIT, PA, TI, PPT...
     * @param documento     documento del propietario actual
     * @throws ConsultaRuntException si la fuente responde sin datos o falla
     */
    DatosRunt consultar(String placa, String tipoDocumento, String documento);
}
